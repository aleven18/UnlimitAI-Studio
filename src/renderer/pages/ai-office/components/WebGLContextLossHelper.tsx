import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'

/** Listens for WebGL context lost/restored events on the underlying canvas */
export function WebGLContextLossHelper({
  onContextLost,
  onContextRestored
}: {
  onContextLost: () => void
  onContextRestored: () => void
}) {
  const { gl } = useThree()
  const lostRef = useRef(onContextLost)
  const restoredRef = useRef(onContextRestored)
  lostRef.current = onContextLost
  restoredRef.current = onContextRestored

  useEffect(() => {
    const canvas = gl.domElement
    const handleLost = (e: Event) => {
      e.preventDefault()
      lostRef.current()
    }
    const handleRestored = () => {
      restoredRef.current()
    }
    canvas.addEventListener('webglcontextlost', handleLost)
    canvas.addEventListener('webglcontextrestored', handleRestored)
    return () => {
      canvas.removeEventListener('webglcontextlost', handleLost)
      canvas.removeEventListener('webglcontextrestored', handleRestored)
    }
  }, [gl])
  return null
}
