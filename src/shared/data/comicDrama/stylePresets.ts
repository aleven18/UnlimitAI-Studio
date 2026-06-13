/**
 * @file Style Presets — built-in visual style definitions for comic-drama generation.
 *
 * Each preset bundles prompt keywords, negative prompts, color palettes,
 * forbidden terms, and an emotion-to-style modifier map so the prompt
 * compiler can inject mood-specific adjustments automatically.
 */

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface StylePreset {
  id: string
  name: string
  nameEn: string
  description: string
  stylePrompt: string
  negativePrompt: string
  colorPalette: string[]
  forbidden: string[]
  emotionColorMap: Record<string, string>
  recommendedModels?: string[]
}

// ---------------------------------------------------------------------------
// Built-in presets
// ---------------------------------------------------------------------------

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'japanese-manga',
    name: '日式漫画',
    nameEn: 'Japanese Manga',
    description: '经典日漫风格：黑白网点纸、墨线勾勒、强烈对比、漫画分镜',
    stylePrompt:
      'japanese manga style, black and white, screentone, ink outlines, high contrast, comic panel layout, manga shading, clean lineart, dramatic lighting',
    negativePrompt: 'color, realistic, photograph, 3d render, low quality, blurry, watermark, text, signature',
    colorPalette: ['#000000', '#ffffff', '#808080', '#c0c0c0', '#404040'],
    forbidden: ['photorealistic', 'oil painting', 'watercolor', 'neon'],
    emotionColorMap: {
      tension: 'heavy screentone, dark ink washes, speed lines',
      joy: 'light screentone, sparkles, soft focus backgrounds',
      sadness: 'rain effects, downward speed lines, muted grey tones',
      anger: 'bold ink splatter, jagged panel borders, intense black fills',
      fear: 'extreme close-up, heavy shadows, cross-hatching',
      surprise: 'impact frames, bright white negative space, radial speed lines'
    },
    recommendedModels: ['kling-v1', 'flux-dev']
  },
  {
    id: 'american-comic',
    name: '美漫',
    nameEn: 'American Comic',
    description: '经典美漫风格：粗线条、鲜艳色彩、半色调网点、动态构图',
    stylePrompt:
      'american comic book style, bold outlines, halftone dots, vibrant colors, dynamic composition, cel shading, comic book panel, superhero art style, graphic novel illustration',
    negativePrompt: 'manga, anime, watercolor, realistic photograph, blurry, low quality, watermark',
    colorPalette: ['#ff0000', '#0000ff', '#ffff00', '#00cc00', '#ff6600', '#333399'],
    forbidden: ['pastel', 'soft', 'watercolor', 'ink wash', 'monochrome'],
    emotionColorMap: {
      tension: 'deep reds and purples, heavy shadow areas, diagonal panel borders',
      joy: 'bright primary colors, sunburst backgrounds, action poses',
      sadness: 'cool blue tones, rain streaks, muted secondary colors',
      anger: 'fiery red-orange gradients, explosive panel breaks, heat distortion',
      fear: 'stark green-purple contrasts, heavy ink shadows, warped perspectives',
      surprise: 'bright flash effects, starburst patterns, zoom-in panels'
    },
    recommendedModels: ['kling-v1', 'flux-dev', 'sd-xl']
  },
  {
    id: 'chinese-manga',
    name: '国漫',
    nameEn: 'Chinese Manga',
    description: '国漫风格：精细线条、中国风配色、水墨元素融合现代漫画',
    stylePrompt:
      'chinese manhua style, fine detailed lineart, traditional chinese color palette, ink wash elements, elegant composition, modern manga panel layout, oriental art style, delicate shading',
    negativePrompt: 'japanese manga, american comic, photograph, 3d render, low quality, blurry, watermark',
    colorPalette: ['#8b0000', '#ffd700', '#2e8b57', '#4169e1', '#f5f5dc', '#708090'],
    forbidden: ['graffiti', 'street art', 'neon punk', 'cyberpunk'],
    emotionColorMap: {
      tension: 'deep vermillion accents, bamboo green shadows, misty backgrounds',
      joy: 'cherry blossom pink, warm gold highlights, flowing ribbon motifs',
      sadness: 'indigo wash, plum blossom imagery, rain on lotus pond',
      anger: 'dragon-fire red, ink splatter, mountain storm backgrounds',
      fear: 'pale jade shadows, moonlit silver, bamboo forest darkness',
      surprise: 'crane-wing patterns, golden sparkle, cloud break rays'
    },
    recommendedModels: ['kling-v1', 'flux-dev']
  },
  {
    id: 'watercolor',
    name: '水彩',
    nameEn: 'Watercolor',
    description: '水彩风格：柔和边缘、渐变色、纸张质感、轻盈透明',
    stylePrompt:
      'watercolor painting style, soft edges, gradient colors, paper texture, translucent washes, delicate brush strokes, wet-on-wet technique, artistic illustration, light and airy',
    negativePrompt: 'sharp lines, digital art, cel shading, manga, comic book, photograph, 3d render, bold outlines',
    colorPalette: ['#87ceeb', '#ffb6c1', '#98fb98', '#dda0dd', '#f0e68c', '#ffe4e1'],
    forbidden: ['sharp edge', 'cel shading', 'bold outline', 'neon', 'metallic'],
    emotionColorMap: {
      tension: 'deep wet washes, bleeding colors, uneven paper texture',
      joy: 'bright warm washes, splatter effects, golden light',
      sadness: 'cool blue-grey washes, dripping runs, muted earth tones',
      anger: 'dark saturated washes, bold brush strokes, red-brown runs',
      fear: 'cold indigo shadows, dry-brustroke texture, foggy overlays',
      surprise: 'bright white paper showing through, spontaneous splatters'
    },
    recommendedModels: ['flux-dev', 'sd-xl']
  },
  {
    id: 'pixel-art',
    name: '像素风',
    nameEn: 'Pixel Art',
    description: '像素艺术风格：8-bit/16-bit 复古感、像素化、受限色板',
    stylePrompt:
      'pixel art style, 16-bit retro game aesthetic, limited color palette, clean pixel edges, dithering, sprite art, retro gaming illustration, pixel-perfect details, nostagic CRT feel',
    negativePrompt: 'realistic, photograph, smooth gradient, anti-aliased, blurry, 3d render, oil painting, watercolor',
    colorPalette: [
      '#000000',
      '#ffffff',
      '#ff0000',
      '#00ff00',
      '#0000ff',
      '#ffff00',
      '#ff00ff',
      '#00ffff',
      '#ff8800',
      '#8800ff'
    ],
    forbidden: ['smooth', 'realistic', 'anti-aliased', 'photograph', 'hd'],
    emotionColorMap: {
      tension: 'dark purple palette, flashing warning colors, narrow scanlines',
      joy: 'bright warm palette, bouncing pixel animation, sparkle sprites',
      sadness: 'blue-grey palette, rain pixel overlay, darkened screen border',
      anger: 'red palette shift, screen shake, fire sprite effects',
      fear: 'limited dark palette, fog-of-war tiles, limited visibility',
      surprise: 'flash-white frame, star-burst sprites, expanded palette moment'
    },
    recommendedModels: ['flux-dev', 'sd-xl']
  },
  {
    id: 'anime-cg',
    name: '日系 CG',
    nameEn: 'Anime CG',
    description: '日系 CG 风格：高质量渲染、赛璐璐上色、柔和光影、精致细节',
    stylePrompt:
      'anime cg illustration, high quality, cel shading, soft lighting, detailed eyes, vibrant but harmonious colors, studio quality, key visual style, anime background art, smooth gradient hair',
    negativePrompt:
      'photograph, realistic human, low quality, blurry, watermark, rough sketch, monochrome, western cartoon',
    colorPalette: ['#ff69b4', '#87ceeb', '#dda0dd', '#ffb347', '#98d8c8', '#f7dc6f'],
    forbidden: ['photorealistic', 'sketch', 'grayscale', 'gritty', 'dark horror'],
    emotionColorMap: {
      tension: 'dramatic rim lighting, dark teal shadows, chromatic aberration',
      joy: 'warm golden hour light, bokeh particles, lens flare',
      sadness: 'cool blue-white moonlight, rain drops, long shadows',
      anger: 'intense backlight, red rim light, dark vignette',
      fear: 'under-lit face, green-tinted shadows, fog overlay',
      surprise: 'bright key light, sparkle particles, high-key exposure'
    },
    recommendedModels: ['kling-v1', 'flux-dev']
  },
  {
    id: 'oil-painting',
    name: '油画',
    nameEn: 'Oil Painting',
    description: '油画风格：厚涂笔触、高饱和度、古典构图、丰富肌理',
    stylePrompt:
      'oil painting style, impasto brushstrokes, rich saturated colors, classical composition, chiaroscuro lighting, canvas texture, masterful color blending, fine art illustration, dramatic shadows',
    negativePrompt: 'digital art, anime, manga, pixel art, photograph, flat colors, vector, low quality',
    colorPalette: ['#8b4513', '#daa520', '#800020', '#2f4f4f', '#f5deb3', '#191970'],
    forbidden: ['pixelated', 'flat', 'cel shading', 'vector', 'neon'],
    emotionColorMap: {
      tension: 'deep chiaroscuro, caravaggio lighting, warm-dark palette',
      joy: 'impressionist light, golden hour palette, loose brushwork',
      sadness: 'turner-esque atmosphere, muted earth tones, misty washes',
      anger: 'thick impasto reds, dark storm backgrounds, slashing strokes',
      fear: 'deep gothic shadows, cool blue-grey tones, mysterious fog',
      surprise: 'sudden bright highlights, baroque light rays, vivid accent color'
    },
    recommendedModels: ['flux-dev', 'sd-xl']
  }
]

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

/** Get a preset by its id. */
export function getStylePresetById(id: string): StylePreset | undefined {
  return STYLE_PRESETS.find((p) => p.id === id)
}

/** Get the emotion modifier for a given preset + emotion. */
export function getEmotionModifier(presetId: string, emotion: string): string {
  const preset = getStylePresetById(presetId)
  if (!preset) return ''
  return preset.emotionColorMap[emotion] ?? ''
}
