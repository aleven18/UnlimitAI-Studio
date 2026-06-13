import { Button, Input, Slider, Tooltip } from '@cherrystudio/ui'
import { AlertTriangle, Check, Droplets, Palette, Sparkles, Upload } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Color scheme roles
const COLOR_ROLES = ['primary', 'secondary', 'accent', 'background', 'text', 'highlight'] as const

// 12 preset color schemes
const PRESET_SCHEMES = [
  { name: '日落', colors: ['#FF6B35', '#F7C59F', '#EFEFD0', '#004E89', '#1A659E', '#FF004F'] },
  { name: '森林', colors: ['#2D6A4F', '#40916C', '#52B788', '#74C69D', '#95D5B2', '#B7E4C7'] },
  { name: '海洋', colors: ['#03045E', '#0077B6', '#00B4D8', '#90E0EF', '#CAF0F8', '#023E8A'] },
  { name: '樱花', colors: ['#FFB3C6', '#FF8FAB', '#FB6F92', '#FF4D6D', '#C9184A', '#590D22'] },
  { name: '赛博朋克', colors: ['#0D0221', '#0F084B', '#26408B', '#A6CFD5', '#C2E7D9', '#F64668'] },
  { name: '复古', colors: ['#D4A373', '#CCD5AE', '#E9EDC9', '#FEFAE0', '#FAEDCD', '#A98467'] },
  { name: '暗夜', colors: ['#10002B', '#240046', '#3C096C', '#5A189A', '#7B2CBF', '#9D4EDD'] },
  { name: '火焰', colors: ['#F94144', '#F3722C', '#F8961E', '#F9844A', '#F9C74F', '#90BE6D'] },
  { name: '薄荷', colors: ['#006D77', '#83C5BE', '#EDF6F9', '#FFDDD2', '#E29578', '#006D77'] },
  { name: '极光', colors: ['#0B132B', '#1C2541', '#3A506B', '#5BC0BE', '#6FFFE9', '#3A506B'] },
  { name: '糖果', colors: ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#6A4C93', '#FF595E'] },
  { name: '水墨', colors: ['#F2F2F2', '#D9D9D9', '#BFBFBF', '#8C8C8C', '#595959', '#262626'] }
]

interface ColorScheme {
  primary: string
  secondary: string
  accent: string
  background: string
  text: string
  highlight: string
}

interface ExtractedColor {
  color: string
  percentage: number
}

interface ColorPaletteProps {
  scheme?: Partial<ColorScheme>
  onSchemeChange?: (scheme: ColorScheme) => void
  consistencyScore?: number
}

const DEFAULT_SCHEME: ColorScheme = {
  primary: '#3B82F6',
  secondary: '#8B5CF6',
  accent: '#F59E0B',
  background: '#F8FAFC',
  text: '#1E293B',
  highlight: '#EF4444'
}

const ColorPalette: FC<ColorPaletteProps> = ({ scheme: extScheme, onSchemeChange, consistencyScore = 85 }) => {
  const { t } = useTranslation()
  const [scheme, setScheme] = useState<ColorScheme>({ ...DEFAULT_SCHEME, ...extScheme })
  const [activeColor, setActiveColor] = useState<keyof ColorScheme | null>(null)
  const [extractedColors, setExtractedColors] = useState<ExtractedColor[]>([])
  const [aiRecommendations, setAiRecommendations] = useState<ColorScheme[]>([])
  const [showAiLoading, setShowAiLoading] = useState(false)
  const ringRef = useRef<HTMLCanvasElement>(null)

  const updateScheme = useCallback(
    (next: ColorScheme) => {
      setScheme(next)
      onSchemeChange?.(next)
    },
    [onSchemeChange]
  )

  // Draw consistency score ring
  useEffect(() => {
    const canvas = ringRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const size = 120
    canvas.width = size
    canvas.height = size
    const cx = size / 2
    const cy = size / 2
    const radius = 48
    const lineWidth = 8

    // Background ring
    ctx.clearRect(0, 0, size, size)
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.strokeStyle = '#E5E7EB'
    ctx.lineWidth = lineWidth
    ctx.stroke()

    // Score ring
    const scoreColor = consistencyScore >= 80 ? '#22C55E' : consistencyScore >= 60 ? '#F59E0B' : '#EF4444'
    const endAngle = -Math.PI / 2 + (consistencyScore / 100) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(cx, cy, radius, -Math.PI / 2, endAngle)
    ctx.strokeStyle = scoreColor
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.stroke()

    // Score text
    ctx.fillStyle = '#1E293B'
    ctx.font = 'bold 24px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(consistencyScore), cx, cy - 6)
    ctx.font = '10px sans-serif'
    ctx.fillStyle = '#6B7280'
    ctx.fillText(t('comicDrama.colorPalette.score', '一致性评分'), cx, cy + 14)
  }, [consistencyScore, t])

  const handleExtractColors = () => {
    // Simulated extraction from reference image
    const mockExtracted: ExtractedColor[] = [
      { color: '#2D3436', percentage: 28 },
      { color: '#636E72', percentage: 22 },
      { color: '#B2BEC3', percentage: 18 },
      { color: '#DFE6E9', percentage: 15 },
      { color: '#D63031', percentage: 10 },
      { color: '#E17055', percentage: 4 },
      { color: '#00B894', percentage: 2 },
      { color: '#6C5CE7', percentage: 1 }
    ]
    setExtractedColors(mockExtracted)
  }

  const handleAiRecommend = () => {
    setShowAiLoading(true)
    // Simulated AI recommendation
    setTimeout(() => {
      setAiRecommendations([
        {
          primary: '#E74C3C',
          secondary: '#2ECC71',
          accent: '#F1C40F',
          background: '#1A1A2E',
          text: '#EAEAEA',
          highlight: '#3498DB'
        },
        {
          primary: '#9B59B6',
          secondary: '#1ABC9C',
          accent: '#E67E22',
          background: '#2C3E50',
          text: '#ECF0F1',
          highlight: '#E74C3C'
        }
      ])
      setShowAiLoading(false)
    }, 1200)
  }

  const applyExtractedColors = () => {
    if (extractedColors.length >= 6) {
      const newScheme: ColorScheme = {
        primary: extractedColors[0].color,
        secondary: extractedColors[1].color,
        accent: extractedColors[2].color,
        background: extractedColors[3].color,
        text: extractedColors[4].color,
        highlight: extractedColors[5].color
      }
      updateScheme(newScheme)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Current scheme preview */}
      <div className="border-b px-4 py-3">
        <div className="mb-2 flex items-center gap-2">
          <Palette className="h-4 w-4 text-blue-500" />
          <span className="font-semibold text-gray-700 text-xs">
            {t('comicDrama.colorPalette.currentScheme', '当前色彩方案')}
          </span>
        </div>
        <div className="flex gap-2">
          {COLOR_ROLES.map((role) => (
            <Tooltip key={role} content={t(`comicDrama.colorPalette.${role}`, role)}>
              <div className="group relative">
                <div
                  className="h-10 w-10 cursor-pointer rounded-lg border border-gray-200 shadow-sm transition-all hover:scale-110"
                  style={{ backgroundColor: scheme[role] }}
                  onClick={() => setActiveColor(activeColor === role ? null : role)}
                />
                {activeColor === role && (
                  <input
                    type="color"
                    className="absolute top-0 left-0 h-10 w-10 cursor-pointer opacity-0"
                    value={scheme[role]}
                    onChange={(e) => updateScheme({ ...scheme, [role]: e.target.value })}
                    onBlur={() => setActiveColor(null)}
                    autoFocus
                  />
                )}
              </div>
            </Tooltip>
          ))}
        </div>
      </div>

      {/* Preset schemes */}
      <div className="border-b px-4 py-3">
        <span className="mb-2 block font-medium text-gray-600 text-xs">
          {t('comicDrama.colorPalette.presets', '预设方案')}
        </span>
        {PRESET_SCHEMES.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground text-sm">
            {t('comicDrama.colorPalette.noSchemes', '暂无色彩方案')}
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {PRESET_SCHEMES.map((preset, i) => (
              <button
                key={i}
                className="flex-shrink-0 rounded-lg border border-gray-200 p-1.5 transition-all hover:border-blue-400 hover:shadow"
                onClick={() => {
                  const newScheme: ColorScheme = {
                    primary: preset.colors[0],
                    secondary: preset.colors[1],
                    accent: preset.colors[2],
                    background: preset.colors[3],
                    text: preset.colors[4],
                    highlight: preset.colors[5]
                  }
                  updateScheme(newScheme)
                }}>
                <div className="flex gap-0.5">
                  {preset.colors.slice(0, 6).map((c, j) => (
                    <div key={j} className="h-3 w-3 rounded-sm" style={{ backgroundColor: c }} />
                  ))}
                </div>
                <span className="mt-1 block text-[10px] text-gray-500">{preset.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Reference image extraction */}
      <div className="border-b px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplets className="h-3.5 w-3.5 text-purple-500" />
            <span className="font-medium text-gray-600 text-xs">
              {t('comicDrama.colorPalette.referenceExtraction', '参考图取色')}
            </span>
          </div>
          <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={handleExtractColors}>
            <Upload className="mr-1 h-3 w-3" />
            {t('comicDrama.colorPalette.extractFromRef', '从参考图提取')}
          </Button>
        </div>
        {extractedColors.length > 0 && (
          <div className="space-y-2">
            <div className="flex gap-1.5">
              {extractedColors.map((ec, i) => (
                <Tooltip key={i} content={`${ec.color} (${ec.percentage}%)`}>
                  <div className="h-8 w-8 rounded border border-gray-200" style={{ backgroundColor: ec.color }} />
                </Tooltip>
              ))}
            </div>
            <Button variant="outline" size="sm" className="h-6 w-full text-[10px]" onClick={applyExtractedColors}>
              <Check className="mr-1 h-3 w-3" />
              {t('comicDrama.colorPalette.applyToScheme', '应用到方案')}
            </Button>
          </div>
        )}
      </div>

      {/* Consistency score */}
      <div className="border-b px-4 py-3">
        <div className="flex items-center gap-4">
          <canvas ref={ringRef} className="flex-shrink-0" />
          <div className="flex-1 space-y-1">
            {consistencyScore < 80 && (
              <div className="flex items-start gap-1.5 rounded-md bg-amber-50 p-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-amber-500" />
                <span className="text-[10px] text-amber-700 leading-tight">
                  {t(
                    'comicDrama.colorPalette.lowConsistencyWarning',
                    '色彩一致性较低，建议调整色彩方案使整体风格更统一'
                  )}
                </span>
              </div>
            )}
            {consistencyScore >= 80 && (
              <div className="flex items-center gap-1.5 rounded-md bg-green-50 p-2">
                <Check className="h-3.5 w-3.5 text-green-500" />
                <span className="text-[10px] text-green-700">
                  {t('comicDrama.colorPalette.consistencyGood', '色彩一致性良好')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI recommendations */}
      <div className="px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span className="font-medium text-gray-600 text-xs">
              {t('comicDrama.colorPalette.aiRecommend', 'AI 色彩建议')}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-6 text-[10px]"
            onClick={handleAiRecommend}
            disabled={showAiLoading}>
            <Sparkles className="mr-1 h-3 w-3" />
            {showAiLoading
              ? t('comicDrama.colorPalette.generating', '生成中...')
              : t('comicDrama.colorPalette.aiRecommendColor', 'AI 推荐色彩')}
          </Button>
        </div>
        {aiRecommendations.length > 0 && (
          <div className="space-y-2">
            {aiRecommendations.map((rec, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg border border-gray-100 bg-gray-50 p-2">
                <div className="flex gap-1">
                  {COLOR_ROLES.map((role) => (
                    <div key={role} className="h-6 w-6 rounded" style={{ backgroundColor: rec[role] }} />
                  ))}
                </div>
                <Button variant="ghost" size="sm" className="ml-auto h-6 text-[10px]" onClick={() => updateScheme(rec)}>
                  {t('comicDrama.colorPalette.apply', '应用')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default ColorPalette
export type { ColorPaletteProps, ColorScheme }
