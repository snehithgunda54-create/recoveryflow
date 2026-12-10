import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  resetWebGLDetectionCache,
  useViewportCapabilities,
} from './useViewportCapabilities';

describe('useViewportCapabilities', () => {
  const originalCreateElement = document.createElement.bind(document);
  const originalMatchMedia = window.matchMedia;
  const originalWebGL = window.WebGLRenderingContext;
  const originalWebGL2 = window.WebGL2RenderingContext;

  beforeEach(() => {
    resetWebGLDetectionCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.matchMedia = originalMatchMedia;
    Object.defineProperty(window, 'WebGLRenderingContext', {
      configurable: true,
      value: originalWebGL,
    });
    Object.defineProperty(window, 'WebGL2RenderingContext', {
      configurable: true,
      value: originalWebGL2,
    });
  });

  it('caches WebGL detection and releases the probe context immediately', () => {
    const loseContext = vi.fn();
    const getContext = vi.fn().mockReturnValue({
      getExtension: vi.fn((name: string) =>
        name === 'WEBGL_lose_context' ? { loseContext } : null,
      ),
    });

    Object.defineProperty(window, 'WebGL2RenderingContext', {
      configurable: true,
      value: function MockWebGL2() {},
    });

    const createElementSpy = vi
      .spyOn(document, 'createElement')
      .mockImplementation((tagName: string) => {
        if (tagName === 'canvas') {
          return { getContext } as unknown as HTMLCanvasElement;
        }
        return originalCreateElement(tagName);
      });

    const first = renderHook(() => useViewportCapabilities());
    const second = renderHook(() => useViewportCapabilities());

    expect(first.result.current.hasWebGL).toBe(true);
    expect(second.result.current.hasWebGL).toBe(true);
    expect(
      createElementSpy.mock.calls.filter(([tagName]) => tagName === 'canvas'),
    ).toHaveLength(1);
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('tracks reduced-motion and mobile media queries and cleans up listeners on unmount', () => {
    const listeners = new Map<string, ((event: MediaQueryListEvent) => void)[]>();
    const removeListenerSpies = new Map<string, ReturnType<typeof vi.fn>>();

    window.matchMedia = vi.fn((query: string) => {
      const removeEventListener = vi.fn(
        (_type: string, cb: (event: MediaQueryListEvent) => void) => {
          listeners.set(
            query,
            (listeners.get(query) ?? []).filter((fn) => fn !== cb),
          );
        },
      );
      removeListenerSpies.set(query, removeEventListener);

      return {
        matches: false,
        media: query,
        addEventListener: (
          _type: string,
          cb: (event: MediaQueryListEvent) => void,
        ) => {
          listeners.set(query, [...(listeners.get(query) ?? []), cb]);
        },
        removeEventListener,
      } as unknown as MediaQueryList;
    });

    const { result, unmount } = renderHook(() => useViewportCapabilities());

    expect(result.current.prefersReducedMotion).toBe(false);
    expect(result.current.isMobile).toBe(false);

    act(() => {
      for (const cb of listeners.get('(prefers-reduced-motion: reduce)') ?? []) {
        cb({ matches: true } as MediaQueryListEvent);
      }
      for (const cb of listeners.get('(max-width: 767px)') ?? []) {
        cb({ matches: true } as MediaQueryListEvent);
      }
    });

    expect(result.current.prefersReducedMotion).toBe(true);
    expect(result.current.isMobile).toBe(true);

    unmount();

    expect(
      removeListenerSpies.get('(prefers-reduced-motion: reduce)'),
    ).toHaveBeenCalledTimes(1);
    expect(removeListenerSpies.get('(max-width: 767px)')).toHaveBeenCalledTimes(
      1,
    );
  });
});
