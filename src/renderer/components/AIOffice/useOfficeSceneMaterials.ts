/**
 * useOfficeSceneMaterials — creates texture-dependent materials for the
 * OfficeRoom scene. Returns memoized materials bound to procedural textures
 * and environment map, plus the textures/envMapHandle for lifecycle disposal.
 */
import { useMemo } from 'react'
import * as THREE from 'three'

import { WALL_NORMAL_SCALE } from './office-materials'
import { acquireSharedEnvMap } from './SharedTextures'
import { createWallNormalMap, createWoodFloorTexture, createWoodTexture } from './textures'

export function useOfficeSceneMaterials() {
  const woodTex = useMemo(() => createWoodTexture(), [])
  const floorTex = useMemo(() => createWoodFloorTexture(), [])
  const wallNormal = useMemo(() => createWallNormalMap(), [])
  const envMapHandle = useMemo(() => acquireSharedEnvMap(), [])
  const envMap = envMapHandle.texture

  const sideWallMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#ddd5cd',
        roughness: 0.7,
        metalness: 0.0,
        normalMap: wallNormal,
        normalScale: WALL_NORMAL_SCALE,
        envMap,
        envMapIntensity: 0.15
      }),
    [wallNormal, envMap]
  )

  const floorMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        roughness: 0.4,
        metalness: 0.05,
        map: floorTex,
        envMap,
        envMapIntensity: 0.3
      }),
    [floorTex, envMap]
  )

  const backWallMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#e8e0d8',
        roughness: 0.7,
        metalness: 0.0,
        normalMap: wallNormal,
        normalScale: WALL_NORMAL_SCALE,
        envMap,
        envMapIntensity: 0.15
      }),
    [wallNormal, envMap]
  )

  const deskSurfaceMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        roughness: 0.35,
        metalness: 0.0,
        map: woodTex,
        envMap,
        envMapIntensity: 0.2
      }),
    [woodTex, envMap]
  )

  return {
    woodTex,
    floorTex,
    wallNormal,
    envMapHandle,
    envMap,
    sideWallMat,
    floorMat,
    backWallMat,
    deskSurfaceMat
  }
}
