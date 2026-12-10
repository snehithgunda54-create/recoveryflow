import { useState, type ReactNode } from 'react';
import { useViewportCapabilities } from '../../hooks/useViewportCapabilities';

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}

export function TiltCard({
  children,
  className = '',
  maxTilt = 4.5,
}: TiltCardProps) {
  const { prefersReducedMotion, isMobile } = useViewportCapabilities();
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, active: false });

  const interactive = !prefersReducedMotion && !isMobile;

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!interactive || event.pointerType !== 'mouse') return;

    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;

    setTilt({
      rotateX: Number((-relY * maxTilt * 2).toFixed(2)),
      rotateY: Number((relX * maxTilt * 2).toFixed(2)),
      active: true,
    });
  }

  function handlePointerLeave() {
    if (tilt.active) {
      setTilt({ rotateX: 0, rotateY: 0, active: false });
    }
  }

  return (
    <div
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerLeave={interactive ? handlePointerLeave : undefined}
      style={
        interactive
          ? {
              transform: `perspective(1100px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) translateZ(${tilt.active ? '4px' : '0px'})`,
              transition: tilt.active
                ? 'transform 120ms ease-out'
                : 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
              transformStyle: 'preserve-3d',
            }
          : undefined
      }
      className={className}
    >
      {children}
    </div>
  );
}
