import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'

/** Tracks actual render-frame rate via useFrame and reports FPS each second */
export function FPSTracker({ onFpsReport }: { onFpsReport: (fps: number) => void }) {
  const frameCountRef = useRef(0)
  const lastTimeRef = useRef(performance.now())
  const callbackRef = useRef(onFpsReport)
  callbackRef.current = onFpsReport

  useFrame(() => {
    frameCountRef.current++
    const now = performance.now()
    if (now - lastTimeRef.current >= 1000) {
      callbackRef.current(frameCountRef.current)
      frameCountRef.current = 0
      lastTimeRef.current = now
    }
  })
  return null
}
