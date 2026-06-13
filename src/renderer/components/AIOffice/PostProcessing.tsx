import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  SMAA,
  SSAO,
  ToneMapping,
  Vignette
} from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import { Fragment, type ReactElement } from 'react'
import { Color, Vector2 } from 'three'

/** Module-level constants to avoid per-render allocations in JSX */
const SSAO_COLOR = new Color(0x000000)
const CHROMATIC_OFFSET = new Vector2(0.001, 0.001)

export type PostProcessingQuality = 'high' | 'medium' | 'low' | 'off'

interface PostProcessingProps {
  /**
   * Quality level controlling which effects are active.
   * - high: all effects (Bloom, SSAO, SMAA, Vignette, ToneMapping, ChromaticAberration)
   * - medium: SMAA + ToneMapping + Vignette (disables expensive Bloom/SSAO/ChromaticAberration)
   * - low: SMAA + ToneMapping only (minimal overhead)
   * - off: no EffectComposer rendered
   */
  quality?: PostProcessingQuality
  /** @deprecated Use quality='off' instead. Backward compat: enabled=false maps to quality='off'. */
  enabled?: boolean
}

/** Resolve quality from legacy `enabled` prop and new `quality` prop. */
function resolveQuality(quality?: PostProcessingQuality, enabled?: boolean): PostProcessingQuality {
  if (quality !== undefined) return quality
  // Backward compat: enabled=false → 'off', enabled=true / undefined → 'high'
  return enabled === false ? 'off' : 'high'
}

/**
 * Cinematic post-processing pipeline for the AI Office scene.
 * Uses @react-three/postprocessing (pmndrs postprocessing wrapper).
 * Effects are conditionally rendered based on the quality prop.
 *
 * EffectComposer requires JSX.Element children (no null/false),
 * so we build a filtered array per quality level.
 */
export default function PostProcessing({ quality, enabled }: PostProcessingProps) {
  const resolved = resolveQuality(quality, enabled)
  if (resolved === 'off') return null

  const isHigh = resolved === 'high'

  // Build children array — EffectComposer children must be JSX.Element (no null/false)
  const children: ReactElement[] = []

  if (isHigh) {
    children.push(
      <Bloom key="bloom" luminanceThreshold={0.7} luminanceSmoothing={0.03} intensity={0.8} mipmapBlur />,
      <SSAO key="ssao" radius={0.5} intensity={0.4} luminanceInfluence={0.5} color={SSAO_COLOR} />,
      <ChromaticAberration key="chromatic" offset={CHROMATIC_OFFSET} />
    )
  }

  children.push(<SMAA key="smaa" />)

  if (resolved !== 'low') {
    children.push(<Vignette key="vignette" darkness={0.4} offset={0.5} blendFunction={BlendFunction.NORMAL} />)
  }

  children.push(<ToneMapping key="tone" mode={ToneMappingMode.ACES_FILMIC} />)

  // enableNormalPass is required for SSAO to render
  return (
    <EffectComposer multisampling={0} enableNormalPass>
      <Fragment key="pp">{children}</Fragment>
    </EffectComposer>
  )
}
