/**
 * Auto-Landscape Viewport & Orientation Manager.
 * Combines native Screen Orientation API + Fullscreen lock (when permitted by the browser/gesture)
 * with automatic CSS 90-degree landscape transformation fallback on portrait mobile viewports.
 */

export function getViewportDimensions() {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 720 };
  }
  const vv = window.visualViewport;
  const width = Math.round(vv?.width || window.innerWidth || 1280);
  const height = Math.round(vv?.height || window.innerHeight || 720);
  return { width, height };
}

export function isTouchOrMobileScreen(width) {
  if (typeof window === 'undefined') return false;
  const coarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const hasTouch = 'ontouchstart' in window || (navigator?.maxTouchPoints || 0) > 0;
  return coarse || hasTouch || width <= 768;
}

export function shouldApplyAutoLandscape(enabled, width, height) {
  if (!enabled) return false;
  if (width <= 0 || height <= 0) return false;
  if (height <= width) return false;
  return isTouchOrMobileScreen(width);
}

export async function tryEnterNativeLandscape() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { fullscreenRequested: false, orientationLocked: false };
  }

  let fullscreenRequested = false;
  let orientationLocked = false;

  const { width, height } = getViewportDimensions();
  const mobileOrPortrait = height > width || isTouchOrMobileScreen(width);
  if (!mobileOrPortrait) {
    return { fullscreenRequested, orientationLocked };
  }

  try {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && docEl?.requestFullscreen) {
      await docEl.requestFullscreen({ navigationUI: 'hide' });
      fullscreenRequested = true;
    }
  } catch {
    // Fullscreen may be blocked by iframe policy or iOS Safari; CSS auto-landscape handles fallback.
  }

  try {
    if (window.screen?.orientation?.lock) {
      await window.screen.orientation.lock('landscape');
      orientationLocked = true;
    }
  } catch {
    // Orientation lock unsupported or blocked in iframe/desktop; CSS auto-landscape handles fallback.
  }

  return { fullscreenRequested, orientationLocked };
}

export function unlockNativeOrientation() {
  if (typeof window === 'undefined') return;
  try {
    window.screen?.orientation?.unlock?.();
  } catch {
    // Ignore unsupported unlock errors
  }
}
