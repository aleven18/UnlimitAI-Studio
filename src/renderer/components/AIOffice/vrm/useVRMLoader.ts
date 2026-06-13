import { useFrame, useThree } from '@react-three/fiber'
import { VRMLoaderPlugin } from '@pixiv/three-vrm'
import type { VRM } from '@pixiv/three-vrm'
import { useCallback, useEffect, useRef, useState } from 'react'
import type * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// ─── Types ────────────────────────────────────────────────────────

/**
 * Proxy interface for VRM blend shape (expression) control.
 * Wraps {@link VRM.expressionManager} to provide a uniform API
 * for LipSync and facial expression drivers.
 */
export interface VRMBlendShapes {
  /** Set the weight of a named expression (e.g. `"aa"`, `"happy"`). */
  setValue(name: string, weight: number): void
  /** Get the current weight of a named expression. Returns `0` when unavailable. */
  getValue(name: string): number
}

/** Return value of the {@link useVRMLoader} hook. */
export interface VRMLoaderResult {
  /** The loaded VRM instance, or `null` while loading / on error. */
  vrm: VRM | null
  /** `true` while a VRM model is being loaded. */
  loading: boolean
  /** Non-null when loading has failed. */
  error: Error | null
  /**
   * Blend-shape proxy for facial expression control.
   * Safe to call even before the VRM finishes loading (no-ops).
   */
  blendShapes: VRMBlendShapes
}

// ─── Blend-shape proxy factory ────────────────────────────────────

/**
 * Create a blend-shape proxy bound to a mutable VRM ref.
 * The proxy delegates to `vrm.expressionManager` when available.
 */
function createBlendShapesProxy(vrmRef: React.RefObject<VRM | null>): VRMBlendShapes {
  return {
    setValue(name: string, weight: number): void {
      vrmRef.current?.expressionManager?.setValue(name, weight)
    },
    getValue(name: string): number {
      return vrmRef.current?.expressionManager?.getValue(name) ?? 0
    }
  }
}

// ─── Resource disposal ────────────────────────────────────────────

/**
 * Deep-dispose all GPU resources held by a VRM scene graph.
 * Traverses meshes (geometry + material) and textures.
 */
function disposeVRM(vrm: VRM): void {
  vrm.scene.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return

    mesh.geometry?.dispose()

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) {
      if (!material) continue
      // Dispose textures referenced by the material
      for (const value of Object.values(material)) {
        const tex = value as THREE.Texture
        if (tex?.isTexture) tex.dispose()
      }
      material.dispose()
    }
  })
}

// ─── Hook ─────────────────────────────────────────────────────────

/**
 * React hook that loads a VRM model from a URL and integrates it with
 * the @react-three/fiber render loop.
 *
 * Responsibilities:
 * - Loads the VRM via {@link GLTFLoader} + {@link VRMLoaderPlugin}.
 * - Adds the model to the scene and disables frustum culling on every mesh.
 * - Calls `vrm.update(delta)` every frame.
 * - Disposes all GPU resources on unmount.
 * - Exposes a blend-shape proxy for LipSync / expression control.
 *
 * **Must be used inside a `<Canvas>` component.**
 *
 * @param url - URL of the `.vrm` file to load. Pass `null` or `undefined`
 *   to skip loading (returns idle state).
 * @returns Current loading state, VRM instance, and blend-shape proxy.
 *
 * @example
 * ```tsx
 * function VRMAvatar({ modelUrl }: { modelUrl: string }) {
 *   const { vrm, loading, error, blendShapes } = useVRMLoader(modelUrl)
 *
 *   // Drive mouth from LipSync
 *   useEffect(() => {
 *     if (!vrm) return
 *     const id = setInterval(() => blendShapes.setValue('aa', getAudioLevel()), 50)
 *     return () => clearInterval(id)
 *   }, [vrm, blendShapes])
 *
 *   if (error) return <mesh />
 *   return null // VRM is added to scene automatically
 * }
 * ```
 */
export function useVRMLoader(url: string | null | undefined): VRMLoaderResult {
  const { scene } = useThree()

  const [vrm, setVRM] = useState<VRM | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  // Stable ref so the useFrame callback and blend-shapes proxy never go stale.
  const vrmRef = useRef<VRM | null>(null)
  // Track the current load request to avoid stale responses.
  const loadIdRef = useRef(0)

  // Keep the ref synchronised with state.
  useEffect(() => {
    vrmRef.current = vrm
  }, [vrm])

  // Memoised blend-shapes proxy — stable reference for the hook's lifetime.
  const blendShapes = useCallback(() => createBlendShapesProxy(vrmRef), [])()

  // ─── VRM update loop ─────────────────────────────────────────
  useFrame((_, delta) => {
    vrmRef.current?.update(delta)
  })

  // ─── Load / reload / cleanup ─────────────────────────────────
  useEffect(() => {
    // Increment load ID so stale callbacks are ignored.
    const currentLoadId = ++loadIdRef.current

    // Reset state from any previous load.
    if (vrmRef.current) {
      scene.remove(vrmRef.current.scene)
      disposeVRM(vrmRef.current)
      vrmRef.current = null
    }
    setVRM(null)
    setError(null)

    if (!url) {
      setLoading(false)
      return
    }

    setLoading(true)

    const loader = new GLTFLoader()
    loader.register((parser) => new VRMLoaderPlugin(parser))

    loader.load(
      url,
      (gltf) => {
        // Ignore if a newer load request superseded us.
        if (currentLoadId !== loadIdRef.current) return

        const loaded = gltf.userData.vrm as VRM | undefined
        if (!loaded) {
          setError(new Error('VRM data not found in glTF — is the file a valid .vrm?'))
          setLoading(false)
          return
        }

        // Disable frustum culling so VRM meshes are always rendered.
        loaded.scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.frustumCulled = false
          }
        })

        scene.add(loaded.scene)
        vrmRef.current = loaded
        setVRM(loaded)
        setLoading(false)
      },
      undefined, // progress callback — intentionally omitted
      (err) => {
        if (currentLoadId !== loadIdRef.current) return
        setError(err instanceof Error ? err : new Error(String(err)))
        setLoading(false)
      }
    )

    // Cleanup on unmount or when url changes.
    return () => {
      if (vrmRef.current) {
        scene.remove(vrmRef.current.scene)
        disposeVRM(vrmRef.current)
        vrmRef.current = null
      }
    }
  }, [url, scene])

  return { vrm, loading, error, blendShapes }
}
