import { useState, useEffect, useRef, RefObject } from 'react';

export type Orientation = 'portrait' | 'landscape';

interface UseOrientationResult {
  orientation: Orientation;
  isLandscape: boolean;
  isPortrait: boolean;
  containerRef: RefObject<HTMLDivElement | null>;
}

/**
 * Hook to detect screen orientation changes.
 * Returns orientation state and a containerRef that can be attached to a root element
 * for more reliable detection in WebView environments.
 */
export function useOrientation(): UseOrientationResult {
  const [orientation, setOrientation] = useState<Orientation>('portrait');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOrientationChange = () => {
      // Direct comparison of dimensions is the most reliable way to detect
      // if the viewport is physically wider than it is tall in a WebView.
      const isLandscape = window.innerWidth > window.innerHeight;
      setOrientation(isLandscape ? 'landscape' : 'portrait');
    };

    // Initial check
    handleOrientationChange();

    // Listen for resize and orientation events
    window.addEventListener('resize', handleOrientationChange);
    window.addEventListener('orientationchange', handleOrientationChange);

    // Safety check with ResizeObserver for WebView edge cases
    const observer = new ResizeObserver(() => handleOrientationChange());
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleOrientationChange);
      window.removeEventListener('orientationchange', handleOrientationChange);
      observer.disconnect();
    };
  }, []);

  return {
    orientation,
    isLandscape: orientation === 'landscape',
    isPortrait: orientation === 'portrait',
    containerRef,
  };
}
