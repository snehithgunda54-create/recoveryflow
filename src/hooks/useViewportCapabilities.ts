import { useEffect, useState } from 'react';

export interface ViewportCapabilities {
  hasWebGL: boolean;
  prefersReducedMotion: boolean;
  isMobile: boolean;
}

function detectWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  if (
    !('WebGLRenderingContext' in window) &&
    !('WebGL2RenderingContext' in window)
  ) {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const context =
      canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl');
    return Boolean(context);
  } catch {
    return false;
  }
}

function readMediaMatch(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

export function useViewportCapabilities(): ViewportCapabilities {
  const [hasWebGL] = useState<boolean>(() => detectWebGL());
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    readMediaMatch('(prefers-reduced-motion: reduce)'),
  );
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    readMediaMatch('(max-width: 767px)'),
  );

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileMq = window.matchMedia('(max-width: 767px)');

    const onMotionChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    const onMobileChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
    };

    motionMq.addEventListener('change', onMotionChange);
    mobileMq.addEventListener('change', onMobileChange);

    return () => {
      motionMq.removeEventListener('change', onMotionChange);
      mobileMq.removeEventListener('change', onMobileChange);
    };
  }, []);

  return { hasWebGL, prefersReducedMotion, isMobile };
}
