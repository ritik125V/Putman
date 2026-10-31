'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface SplitPaneResizerProps {
  responsePanelHeight: number;
  onHeightChange: (height: number) => void;
  containerRef?: React.RefObject<HTMLElement | null>;
  minHeight?: number;
  className?: string;
  onMouseDown?: (e: React.MouseEvent) => void;
  onTouchStart?: (e: React.TouchEvent) => void;
}

export function SplitPaneResizer({
  responsePanelHeight,
  onHeightChange,
  containerRef,
  minHeight = 100,
  className = '',
  onMouseDown,
  onTouchStart,
}: SplitPaneResizerProps) {
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef<number>(0);
  const startHeightRef = useRef<number>(responsePanelHeight);
  const rafIdRef = useRef<number | null>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    dragStartYRef.current = e.clientY;
    startHeightRef.current = responsePanelHeight;
    setIsDragging(true);
    if (onMouseDown) onMouseDown(e);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      dragStartYRef.current = e.touches[0].clientY;
      startHeightRef.current = responsePanelHeight;
      setIsDragging(true);
      if (onTouchStart) onTouchStart(e);
    }
  };

  useEffect(() => {
    const handleMove = (clientY: number) => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      rafIdRef.current = requestAnimationFrame(() => {
        const deltaY = clientY - dragStartYRef.current;
        const newHeight = startHeightRef.current - deltaY;
        const totalContainerH = containerRef?.current ? containerRef.current.clientHeight : 700;
        const maxH = Math.max(150, totalContainerH - 180);
        const clampedHeight = Math.max(minHeight, Math.min(maxH, newHeight));
        onHeightChange(clampedHeight);
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        handleMove(e.clientY);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isDragging && e.touches.length > 0) {
        handleMove(e.touches[0].clientY);
      }
    };

    const handleStopDrag = () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      setIsDragging(false);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };

    if (isDragging) {
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'row-resize';
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('mouseup', handleStopDrag);
      window.addEventListener('touchmove', handleTouchMove, { passive: true });
      window.addEventListener('touchend', handleStopDrag);
    }

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleStopDrag);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleStopDrag);
    };
  }, [isDragging, containerRef, minHeight, onHeightChange]);

  return (
    <div
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      className={`w-full h-3.5 my-0.5 cursor-row-resize flex items-center justify-center transition-colors select-none group shrink-0 rounded-md ${
        isDragging ? 'bg-blue-600/70 shadow-sm' : 'bg-[#18181c] hover:bg-blue-500/30'
      } ${className}`}
      title="Drag up/down to resize Request & Response panels"
    >
      <div
        className={`h-1 rounded-full transition-all pointer-events-none ${
          isDragging ? 'w-24 bg-white' : 'w-12 bg-neutral-600 group-hover:bg-blue-400'
        }`}
      />
    </div>
  );
}
