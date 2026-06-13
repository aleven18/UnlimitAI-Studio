import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import type * as THREE from 'three'

/** Inner component that exposes gl for screenshots */
export function ScreenshotHelper({ onGlReady }: { onGlReady: (gl: THREE.WebGLRenderer) => void }) {
  const { gl } = useThree()
  useEffect(() => {
    onGlReady(gl)
  }, [gl, onGlReady])
  return null
}
