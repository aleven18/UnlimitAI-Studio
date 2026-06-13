/**
 * Tests for PostProcessing component.
 *
 * Tests conditional rendering based on the quality prop (and backward-compat enabled prop).
 * Mocks @react-three/postprocessing to avoid WebGL dependencies.
 */

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import PostProcessing from '../PostProcessing'

// ─── Mocks ────────────────────────────────────────────────────────

const MockBloom = vi.fn(({ children }) => children)
const MockSSAO = vi.fn(({ children }) => children)
const MockSMAA = vi.fn(() => null)
const MockVignette = vi.fn(({ children }) => children)
const MockToneMapping = vi.fn(() => null)
const MockChromaticAberration = vi.fn(() => null)
const MockEffectComposer = vi.fn(({ children }) => <div data-testid="effect-composer">{children}</div>)

vi.mock('@react-three/postprocessing', () => ({
  EffectComposer: ({ children }: any) => MockEffectComposer({ children }),
  Bloom: (props: any) => MockBloom(props),
  SSAO: (props: any) => MockSSAO(props),
  SMAA: () => MockSMAA(),
  Vignette: (props: any) => MockVignette(props),
  ToneMapping: () => MockToneMapping(),
  ChromaticAberration: () => MockChromaticAberration()
}))

vi.mock('postprocessing', () => ({
  BlendFunction: { NORMAL: 0 },
  ToneMappingMode: { ACES_FILMIC: 4 }
}))

// ─── Tests ─────────────────────────────────────────────────────────

describe('PostProcessing', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  // ─── Backward compatibility (enabled prop) ─────────────────────

  it('renders EffectComposer when enabled=true (default)', () => {
    const { getByTestId } = render(<PostProcessing enabled={true} />)
    expect(getByTestId('effect-composer')).toBeTruthy()
  })

  it('renders all effect children when enabled=true (backward compat)', () => {
    render(<PostProcessing enabled={true} />)
    expect(MockBloom).toHaveBeenCalled()
    expect(MockSSAO).toHaveBeenCalled()
    expect(MockSMAA).toHaveBeenCalled()
    expect(MockVignette).toHaveBeenCalled()
    expect(MockToneMapping).toHaveBeenCalled()
    expect(MockChromaticAberration).toHaveBeenCalled()
  })

  it('renders nothing when enabled=false (backward compat)', () => {
    const { container } = render(<PostProcessing enabled={false} />)
    expect(container.firstChild).toBeNull()
    expect(MockEffectComposer).not.toHaveBeenCalled()
  })

  it('defaults to high quality when no props given', () => {
    const { getByTestId } = render(<PostProcessing />)
    expect(getByTestId('effect-composer')).toBeTruthy()
    // high quality → all effects
    expect(MockBloom).toHaveBeenCalled()
    expect(MockSSAO).toHaveBeenCalled()
    expect(MockChromaticAberration).toHaveBeenCalled()
  })

  // ─── quality='high' — all effects ──────────────────────────────

  it('quality=high renders all effects', () => {
    render(<PostProcessing quality="high" />)
    expect(MockEffectComposer).toHaveBeenCalled()
    expect(MockBloom).toHaveBeenCalled()
    expect(MockSSAO).toHaveBeenCalled()
    expect(MockSMAA).toHaveBeenCalled()
    expect(MockVignette).toHaveBeenCalled()
    expect(MockToneMapping).toHaveBeenCalled()
    expect(MockChromaticAberration).toHaveBeenCalled()
  })

  // ─── quality='medium' — SMAA + ToneMapping + Vignette ──────────

  it('quality=medium renders EffectComposer', () => {
    const { getByTestId } = render(<PostProcessing quality="medium" />)
    expect(getByTestId('effect-composer')).toBeTruthy()
  })

  it('quality=medium renders SMAA + ToneMapping + Vignette', () => {
    render(<PostProcessing quality="medium" />)
    expect(MockSMAA).toHaveBeenCalled()
    expect(MockToneMapping).toHaveBeenCalled()
    expect(MockVignette).toHaveBeenCalled()
  })

  it('quality=medium does NOT render Bloom, SSAO, ChromaticAberration', () => {
    render(<PostProcessing quality="medium" />)
    expect(MockBloom).not.toHaveBeenCalled()
    expect(MockSSAO).not.toHaveBeenCalled()
    expect(MockChromaticAberration).not.toHaveBeenCalled()
  })

  // ─── quality='low' — SMAA + ToneMapping only ───────────────────

  it('quality=low renders EffectComposer', () => {
    const { getByTestId } = render(<PostProcessing quality="low" />)
    expect(getByTestId('effect-composer')).toBeTruthy()
  })

  it('quality=low renders only SMAA + ToneMapping', () => {
    render(<PostProcessing quality="low" />)
    expect(MockSMAA).toHaveBeenCalled()
    expect(MockToneMapping).toHaveBeenCalled()
  })

  it('quality=low does NOT render Bloom, SSAO, Vignette, ChromaticAberration', () => {
    render(<PostProcessing quality="low" />)
    expect(MockBloom).not.toHaveBeenCalled()
    expect(MockSSAO).not.toHaveBeenCalled()
    expect(MockVignette).not.toHaveBeenCalled()
    expect(MockChromaticAberration).not.toHaveBeenCalled()
  })

  // ─── quality='off' — no EffectComposer ─────────────────────────

  it('quality=off renders nothing', () => {
    const { container } = render(<PostProcessing quality="off" />)
    expect(container.firstChild).toBeNull()
    expect(MockEffectComposer).not.toHaveBeenCalled()
  })

  // ─── quality takes precedence over enabled ─────────────────────

  it('quality prop takes precedence over enabled prop', () => {
    // enabled=false but quality='high' → should render all effects
    render(<PostProcessing enabled={false} quality="high" />)
    expect(MockEffectComposer).toHaveBeenCalled()
    expect(MockBloom).toHaveBeenCalled()
  })

  // ─── Prop forwarding ───────────────────────────────────────────

  it('passes correct Bloom props at high quality', () => {
    render(<PostProcessing quality="high" />)
    expect(MockBloom).toHaveBeenCalledWith(
      expect.objectContaining({
        luminanceThreshold: 0.7,
        intensity: 0.8,
        mipmapBlur: true
      })
    )
  })

  it('passes correct SSAO props at high quality', () => {
    render(<PostProcessing quality="high" />)
    expect(MockSSAO).toHaveBeenCalledWith(
      expect.objectContaining({
        radius: 0.5,
        intensity: 0.4
      })
    )
  })

  it('passes correct Vignette props at high quality', () => {
    render(<PostProcessing quality="high" />)
    expect(MockVignette).toHaveBeenCalledWith(
      expect.objectContaining({
        darkness: 0.4,
        offset: 0.5
      })
    )
  })

  it('passes correct Vignette props at medium quality', () => {
    render(<PostProcessing quality="medium" />)
    expect(MockVignette).toHaveBeenCalledWith(
      expect.objectContaining({
        darkness: 0.4,
        offset: 0.5
      })
    )
  })
})
