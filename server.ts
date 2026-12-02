import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { renderOgPngBuffer } from './src/seo/ogImageRenderer.js';
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  buildSocialMetaTagsHtmlParts,
  getAllCanonicalPaths,
  resolvePageMetadata,
} from './src/seo/pageMetadata.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

function firstHeaderVal(val: string | string[] | undefined): string {
  if (!val) return '';
  const raw = Array.isArray(val) ? val[0] : val;
  return raw.split(',')[0].trim();
}

function isLocalHostname(host: string): boolean {
  const bare = host.split(':')[0].toLowerCase();
  return bare === 'localhost' || bare === '127.0.0.1' || bare === '0.0.0.0' || bare === '[::1]';
}

function resolvePublicOrigin(req: Request): string {
  const forwardedHost = firstHeaderVal(req.headers['x-forwarded-host']);
  const hostHeader = forwardedHost || firstHeaderVal(req.headers.host);
  const forwardedProto = firstHeaderVal(req.headers['x-forwarded-proto']).toLowerCase();
  const envAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');

  if (hostHeader && !isLocalHostname(hostHeader)) {
    const proto = forwardedProto === 'http' && !hostHeader.includes('.run.app') ? 'http' : 'https';
    return `${proto}://${hostHeader}`;
  }

  if (envAppUrl && envAppUrl.startsWith('https://') && !envAppUrl.includes('MY_APP_URL')) {
    return envAppUrl;
  }

  if (hostHeader) {
    const proto = forwardedProto === 'https' ? 'https' : 'http';
    return `${proto}://${hostHeader}`;
  }

  return `http://localhost:${PORT}`;
}

function injectMetaIntoHtml(html: string, routeMeta: ReturnType<typeof resolvePageMetadata>, origin: string): string {
  const { html: metaTagsHtml } = buildSocialMetaTagsHtmlParts(routeMeta, origin);
  const markerRegex = /<!-- OG_META_START -->[\s\S]*?<!-- OG_META_END -->/;
  const replacement = `<!-- OG_META_START -->\n    ${metaTagsHtml}\n    <!-- OG_META_END -->`;

  if (markerRegex.test(html)) {
    return html.replace(markerRegex, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');

  // Health check
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  // Public 1200x630 Open Graph PNG Image Endpoint (supports GET + HEAD for Facebook/WhatsApp/Messenger/Twitter crawlers)
  app.get('/og-image/:slug', (req: Request, res: Response) => {
    try {
      const slug = String(req.params.slug || 'home');
      const pngBuffer = renderOgPngBuffer(slug);
      res.status(200);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Length', String(pngBuffer.length));
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(pngBuffer);
    } catch (err) {
      console.error('[OG] Failed to render OG image:', err);
      res.status(500).send('Failed to generate Open Graph image');
    }
  });

  app.head('/og-image/:slug', (req: Request, res: Response) => {
    try {
      const slug = String(req.params.slug || 'home');
      const pngBuffer = renderOgPngBuffer(slug);
      res.status(200);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Length', String(pngBuffer.length));
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.end();
    } catch {
      res.status(500).end();
    }
  });

  // Diagnostic API returning resolved OG + Twitter metadata for any path
  app.get('/api/og-preview', (req: Request, res: Response) => {
    const targetPath = typeof req.query.path === 'string' ? req.query.path : '/';
    const origin = resolvePublicOrigin(req);
    const routeMeta = resolvePageMetadata(targetPath);
    const { data } = buildSocialMetaTagsHtmlParts(routeMeta, origin);
    res.status(200).json({
      ...data,
      pageKey: routeMeta.pageKey,
      canonicalPath: routeMeta.canonicalPath,
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
    });
  });

  // Robots & Dynamic Sitemap for search engines & social bots
  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    res.status(200).type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Allow: /og-image/',
        `Sitemap: ${origin}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolvePublicOrigin(req);
    const urls = getAllCanonicalPaths()
      .map(
        (p) =>
          `  <url>\n    <loc>${escapeXml(`${origin}${p}`)}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>${p === '/' ? '1.0' : '0.8'}</priority>\n  </url>`
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
    res.status(200).type('application/xml').send(xml);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });

    app.use(vite.middlewares);

    app.use(async (req: Request, res: Response, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
      }
      const urlPath = req.originalUrl || '/';
      if (
        urlPath.startsWith('/api/') ||
        urlPath.startsWith('/og-image/') ||
        /\.[a-z0-9]+(\?.*)?$/i.test(urlPath.split('?')[0])
      ) {
        return next();
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(urlPath, rawHtml);
        const origin = resolvePublicOrigin(req);
        const routeMeta = resolvePageMetadata(urlPath);
        const finalHtml = injectMetaIntoHtml(transformed, routeMeta, origin);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache',
          })
          .end(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const prodIndexPath = path.join(distDir, 'index.html');
    const prodHtmlTemplate = fs.existsSync(prodIndexPath)
      ? fs.readFileSync(prodIndexPath, 'utf-8')
      : fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');

    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
      })
    );

    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
      }
      const urlPath = req.originalUrl || '/';
      if (urlPath.startsWith('/api/') || urlPath.startsWith('/og-image/')) {
        return next();
      }
      const origin = resolvePublicOrigin(req);
      const routeMeta = resolvePageMetadata(urlPath);
      const finalHtml = injectMetaIntoHtml(prodHtmlTemplate, routeMeta, origin);
      res
        .status(200)
        .set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=0, must-revalidate',
        })
        .send(finalHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gotcha! Hollow server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
