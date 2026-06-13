/**
 * Tests for useOfficeScreenMaterials hook.
 *
 * Validates screen material creation — emissive colors,
 * emissiveIntensity, roughness, and MeshPhysicalMaterial type.
 */

import { renderHook } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useOfficeScreenMaterials } from '../useOfficeScreenMaterials'

// ─── Tests ────────────────────────────────────────────────────────

describe('useOfficeScreenMaterials', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  // ─── Return shape ───────────────────────────────────────────

  it('returns all expected properties', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())

    const keys = Object.keys(result.current)
    expect(keys).toContain('monitorScreenMat')
    expect(keys).toContain('laptopScreenMat')
    expect(keys).toContain('phoneScreenMat')
  })

  // ─── Material types ────────────────────────────────────────

  it('monitorScreenMat is a MeshPhysicalMaterial instance', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.monitorScreenMat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })

  it('laptopScreenMat is a MeshPhysicalMaterial instance', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.laptopScreenMat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })

  it('phoneScreenMat is a MeshPhysicalMaterial instance', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.phoneScreenMat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })

  // ─── Monitor screen material ───────────────────────────────

  it('monitorScreenMat has correct emissive color', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    const mat = result.current.monitorScreenMat
    expect(mat.emissive.getHexString()).toBe('4361ee')
  })

  it('monitorScreenMat has correct emissiveIntensity', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.monitorScreenMat.emissiveIntensity).toBeCloseTo(0.3)
  })

  it('monitorScreenMat has correct roughness', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.monitorScreenMat.roughness).toBeCloseTo(0.1)
  })

  // ─── Laptop screen material ────────────────────────────────

  it('laptopScreenMat has correct emissive color', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    const mat = result.current.laptopScreenMat
    expect(mat.emissive.getHexString()).toBe('4466cc')
  })

  it('laptopScreenMat has correct emissiveIntensity', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.laptopScreenMat.emissiveIntensity).toBeCloseTo(0.2)
  })

  it('laptopScreenMat has correct roughness', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.laptopScreenMat.roughness).toBeCloseTo(0.1)
  })

  // ─── Phone screen material ─────────────────────────────────

  it('phoneScreenMat has correct emissive color', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    const mat = result.current.phoneScreenMat
    expect(mat.emissive.getHexString()).toBe('3355aa')
  })

  it('phoneScreenMat has correct emissiveIntensity', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.phoneScreenMat.emissiveIntensity).toBeCloseTo(0.15)
  })

  it('phoneScreenMat has correct roughness', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    expect(result.current.phoneScreenMat.roughness).toBeCloseTo(0.1)
  })

  // ─── useMemo stability ─────────────────────────────────────

  it('returns same references on re-render (useMemo stability)', () => {
    const { result, rerender } = renderHook(() => useOfficeScreenMaterials())

    const first = result.current
    rerender()
    const second = result.current

    expect(second.monitorScreenMat).toBe(first.monitorScreenMat)
    expect(second.laptopScreenMat).toBe(first.laptopScreenMat)
    expect(second.phoneScreenMat).toBe(first.phoneScreenMat)
  })

  // ─── Distinct instances ────────────────────────────────────

  it('each screen material is a distinct instance', () => {
    const { result } = renderHook(() => useOfficeScreenMaterials())
    const { monitorScreenMat, laptopScreenMat, phoneScreenMat } = result.current

    expect(monitorScreenMat).not.toBe(laptopScreenMat)
    expect(laptopScreenMat).not.toBe(phoneScreenMat)
    expect(monitorScreenMat).not.toBe(phoneScreenMat)
  })
})
