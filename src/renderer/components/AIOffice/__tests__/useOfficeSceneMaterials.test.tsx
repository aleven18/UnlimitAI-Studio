/**
 * Tests for useOfficeSceneMaterials hook.
 *
 * Validates returned textures, materials, envMapHandle lifecycle,
 * and useMemo stability. Mocks texture generators and SharedTextures
 * so tests are independent of GPU/WebGL/canvas environment.
 */

import { renderHook } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

// ─── Mock texture generators ──────────────────────────────────────

const mockWoodTex = new THREE.CanvasTexture(document.createElement('canvas'))
const mockFloorTex = new THREE.CanvasTexture(document.createElement('canvas'))
const mockWallNormal = new THREE.CanvasTexture(document.createElement('canvas'))

vi.mock('../textures', () => ({
  createWoodTexture: () => mockWoodTex,
  createWoodFloorTexture: () => mockFloorTex,
  createWallNormalMap: () => mockWallNormal
}))

// ─── Mock SharedTextures ──────────────────────────────────────────

const mockEnvMap = new THREE.Texture()
const mockRelease = vi.fn()

vi.mock('../SharedTextures', () => ({
  acquireSharedEnvMap: () => ({
    texture: mockEnvMap,
    release: mockRelease
  })
}))

// ─── Mock office-materials ────────────────────────────────────────

vi.mock('../office-materials', () => ({
  WALL_NORMAL_SCALE: new THREE.Vector2(0.3, 0.3)
}))

// Import after mocks are set up
import { useOfficeSceneMaterials } from '../useOfficeSceneMaterials'

// ─── Tests ────────────────────────────────────────────────────────

describe('useOfficeSceneMaterials', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  // ─── Return shape ───────────────────────────────────────────

  it('returns all expected properties', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())

    const keys = Object.keys(result.current)
    expect(keys).toContain('woodTex')
    expect(keys).toContain('floorTex')
    expect(keys).toContain('wallNormal')
    expect(keys).toContain('envMapHandle')
    expect(keys).toContain('envMap')
    expect(keys).toContain('sideWallMat')
    expect(keys).toContain('floorMat')
    expect(keys).toContain('backWallMat')
    expect(keys).toContain('deskSurfaceMat')
  })

  // ─── Texture identity ──────────────────────────────────────

  it('woodTex is the result of createWoodTexture', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.woodTex).toBe(mockWoodTex)
  })

  it('floorTex is the result of createWoodFloorTexture', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.floorTex).toBe(mockFloorTex)
  })

  it('wallNormal is the result of createWallNormalMap', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.wallNormal).toBe(mockWallNormal)
  })

  // ─── Material types ────────────────────────────────────────

  it('sideWallMat is a MeshPhysicalMaterial instance', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.sideWallMat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })

  it('floorMat is a MeshPhysicalMaterial instance', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.floorMat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })

  it('backWallMat is a MeshPhysicalMaterial instance', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.backWallMat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })

  it('deskSurfaceMat is a MeshPhysicalMaterial instance', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.deskSurfaceMat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })

  // ─── Material properties ───────────────────────────────────

  it('sideWallMat has correct color and roughness', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    const mat = result.current.sideWallMat
    expect(mat.color.getHexString()).toBe('ddd5cd')
    expect(mat.roughness).toBe(0.7)
  })

  it('floorMat has correct roughness, metalness, and envMapIntensity', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    const mat = result.current.floorMat
    expect(mat.roughness).toBe(0.4)
    expect(mat.metalness).toBeCloseTo(0.05)
    expect(mat.envMapIntensity).toBe(0.3)
  })

  it('backWallMat has correct color and roughness', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    const mat = result.current.backWallMat
    expect(mat.color.getHexString()).toBe('e8e0d8')
    expect(mat.roughness).toBe(0.7)
  })

  it('deskSurfaceMat has correct roughness and metalness', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    const mat = result.current.deskSurfaceMat
    expect(mat.roughness).toBeCloseTo(0.35)
    expect(mat.metalness).toBe(0)
  })

  // ─── Texture-to-material bindings ──────────────────────────

  it('sideWallMat has wallNormal as normalMap', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.sideWallMat.normalMap).toBe(result.current.wallNormal)
  })

  it('backWallMat has wallNormal as normalMap', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.backWallMat.normalMap).toBe(result.current.wallNormal)
  })

  it('floorMat has floorTex as map', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.floorMat.map).toBe(result.current.floorTex)
  })

  it('deskSurfaceMat has woodTex as map', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.deskSurfaceMat.map).toBe(result.current.woodTex)
  })

  // ─── envMapHandle ──────────────────────────────────────────

  it('envMapHandle has a release method', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(typeof result.current.envMapHandle.release).toBe('function')
  })

  it('envMap is the texture from envMapHandle', () => {
    const { result } = renderHook(() => useOfficeSceneMaterials())
    expect(result.current.envMap).toBe(result.current.envMapHandle.texture)
  })

  // ─── useMemo stability ─────────────────────────────────────

  it('returns same references on re-render (useMemo stability)', () => {
    const { result, rerender } = renderHook(() => useOfficeSceneMaterials())

    const first = result.current
    rerender()
    const second = result.current

    expect(second.woodTex).toBe(first.woodTex)
    expect(second.floorTex).toBe(first.floorTex)
    expect(second.wallNormal).toBe(first.wallNormal)
    expect(second.envMapHandle).toBe(first.envMapHandle)
    expect(second.envMap).toBe(first.envMap)
    expect(second.sideWallMat).toBe(first.sideWallMat)
    expect(second.floorMat).toBe(first.floorMat)
    expect(second.backWallMat).toBe(first.backWallMat)
    expect(second.deskSurfaceMat).toBe(first.deskSurfaceMat)
  })
})
