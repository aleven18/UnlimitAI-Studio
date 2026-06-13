import { Badge, Button, Input, Slider, Tooltip } from '@cherrystudio/ui'
import { Minus, Plus, Scissors, Wand2, FileText, Languages, ChevronDown } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Quick negative prompt tag categories
const NEGATIVE_CATEGORIES = [
  {
    key: 'body',
    label: '人体',
    tags: [
      'bad anatomy',
      'extra fingers',
      'missing fingers',
      'extra limbs',
      'mutated hands',
      'deformed',
      'poorly drawn face'
    ]
  },
  {
    key: 'background',
    label: '背景',
    tags: ['cluttered background', 'busy background', 'text', 'watermark', 'logo', 'signature']
  },
  {
    key: 'lighting',
    label: '光影',
    tags: ['overexposed', 'underexposed', 'bad lighting', 'lens flare', 'chromatic aberration']
  },
  {
    key: 'color',
    label: '色彩',
    tags: ['grayscale', 'desaturated', 'oversaturated', 'color bleed', 'wrong colors']
  },
  {
    key: 'style',
    label: '风格',
    tags: ['blurry', 'low quality', 'low resolution', 'jpeg artifacts', 'cropped', 'worst quality']
  }
] as const

const PROMPT_TEMPLATES = [
  { id: 'manga-scene', label: '漫画场景' },
  { id: 'anime-character', label: '动漫角色' },
  { id: 'realistic-portrait', label: '写实肖像' },
  { id: 'landscape-panorama', label: '风景全景' },
  { id: 'action-dynamic', label: '动作动态' },
  { id: 'emotional-closeup', label: '情感特写' },
  { id: 'dialogue-scene', label: '对话场景' },
  { id: 'dramatic-lighting', label: '戏剧性光影' },
  { id: 'fantasy-world', label: '奇幻世界' },
  { id: 'urban-street', label: '城市街景' },
  { id: 'interior-room', label: '室内场景' },
  { id: 'battle-scene', label: '战斗场景' },
  { id: 'romantic-moment', label: '浪漫瞬间' },
  { id: 'horror-atmosphere', label: '恐怖氛围' },
  { id: 'comedy-expression', label: '搞笑表情' },
  { id: 'flashback-memory', label: '回忆闪回' },
  { id: 'establishing-shot', label: '建立镜头' },
  { id: 'montage-sequence', label: '蒙太奇' },
  { id: 'cliffhanger', label: '悬念结尾' },
  { id: 'title-page', label: '标题页' }
] as const

const MAX_TOKENS = 75

interface PromptWorkbenchProps {
  positivePrompt?: string
  negativePrompt?: string
  onPositiveChange?: (value: string) => void
  onNegativeChange?: (value: string) => void
}

const PromptWorkbench: FC<PromptWorkbenchProps> = ({
  positivePrompt: extPositive,
  negativePrompt: extNegative,
  onPositiveChange,
  onNegativeChange
}) => {
  const { t } = useTranslation()
  const [positive, setPositive] = useState(extPositive ?? '')
  const [negative, setNegative] = useState(extNegative ?? '')
  const [showAnalysis, setShowAnalysis] = useState(false)
  const positiveRef = useRef<HTMLTextAreaElement>(null)

  // Token estimation: rough approximation
  const estimateTokens = (text: string) => Math.ceil(text.split(/[\s,]+/).filter(Boolean).length * 0.75)

  const posTokens = useMemo(() => estimateTokens(positive), [positive])
  const negTokens = useMemo(() => estimateTokens(negative), [negative])
  const posChars = positive.length
  const posParagraphs = positive.split('\n').filter(Boolean).length

  // Weight wrap selected text
  const wrapSelection = (factor: number) => {
    const el = positiveRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    if (start === end) return
    const selected = positive.substring(start, end)
    const wrapped = `(${selected}:${factor})`
    const next = positive.substring(0, start) + wrapped + positive.substring(end)
    setPositive(next)
    onPositiveChange?.(next)
  }

  // Insert BREAK
  const insertBreak = () => {
    const el = positiveRef.current
    if (!el) return
    const pos = el.selectionStart
    const next = positive.substring(0, pos) + ' BREAK ' + positive.substring(pos)
    setPositive(next)
    onPositiveChange?.(next)
  }

  const handlePositiveChange = useCallback(
    (val: string) => {
      setPositive(val)
      onPositiveChange?.(val)
    },
    [onPositiveChange]
  )

  const handleNegativeChange = useCallback(
    (val: string) => {
      setNegative(val)
      onNegativeChange?.(val)
    },
    [onNegativeChange]
  )

  // Toggle negative tag
  const toggleNegTag = (tag: string) => {
    const tags = negative
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const idx = tags.indexOf(tag)
    let next: string
    if (idx >= 0) {
      tags.splice(idx, 1)
      next = tags.join(', ')
    } else {
      next = negative ? `${negative}, ${tag}` : tag
    }
    handleNegativeChange(next)
  }

  // Conflict detection
  const conflicts = useMemo(() => {
    const posWords = new Set(
      positive
        .toLowerCase()
        .split(/[\s,()]+/)
        .filter(Boolean)
    )
    const negWords = new Set(
      negative
        .toLowerCase()
        .split(/[\s,()]+/)
        .filter(Boolean)
    )
    const result: string[] = []
    for (const w of posWords) {
      if (negWords.has(w) && w.length > 3) result.push(w)
    }
    return result
  }, [positive, negative])

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-1 border-b px-3 py-2">
        <Tooltip content={t('comicDrama.promptWorkbench.weightUp', '增强权重 (+1.3)')}>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => wrapSelection(1.3)}>
            <Plus className="mr-1 h-3 w-3" />
            +1.3
          </Button>
        </Tooltip>
        <Tooltip content={t('comicDrama.promptWorkbench.weightDown', '减弱权重 (0.7)')}>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => wrapSelection(0.7)}>
            <Minus className="mr-1 h-3 w-3" />
            0.7
          </Button>
        </Tooltip>
        <Tooltip content={t('comicDrama.promptWorkbench.break', '区域分隔 BREAK')}>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={insertBreak}>
            <Scissors className="mr-1 h-3 w-3" />
            BREAK
          </Button>
        </Tooltip>

        <div className="mx-2 h-4 w-px bg-gray-200" />

        {/* Template dropdown */}
        <div className="relative">
          <select
            className="h-7 rounded border bg-white px-2 text-xs"
            value=""
            onChange={(e) => {
              if (e.target.value) {
                // TODO: load template prompt
              }
            }}>
            <option value="">{t('comicDrama.promptWorkbench.template', 'Prompt 模板')}</option>
            {PROMPT_TEMPLATES.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Dual-column editor */}
      <div className="flex flex-1 divide-x overflow-hidden">
        {/* Positive prompt */}
        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between border-b px-3 py-1">
            <span className="font-medium text-gray-700 text-xs">
              {t('comicDrama.promptWorkbench.positive', '正面提示词')}
            </span>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" className="h-6 text-xs">
                <Wand2 className="mr-1 h-3 w-3" />
                {t('comicDrama.promptWorkbench.aiExpand', 'AI 扩写')}
              </Button>
              <Button variant="ghost" size="sm" className="h-6 text-xs">
                <FileText className="mr-1 h-3 w-3" />
                {t('comicDrama.promptWorkbench.aiSimplify', 'AI 精简')}
              </Button>
              <Button variant="ghost" size="sm" className="h-6 text-xs">
                <Languages className="mr-1 h-3 w-3" />
                {t('comicDrama.promptWorkbench.translateEn', '翻译英文')}
              </Button>
            </div>
          </div>
          <textarea
            ref={positiveRef}
            className="flex-1 resize-none p-3 font-mono text-xs outline-none"
            value={positive}
            onChange={(e) => handlePositiveChange(e.target.value)}
            placeholder={t('comicDrama.promptWorkbench.positivePlaceholder', '输入正面提示词...')}
          />
          <div className="flex items-center gap-3 border-t px-3 py-1 text-gray-500 text-xs">
            <span>
              Token: <span className={posTokens > MAX_TOKENS ? 'font-semibold text-red-500' : ''}>{posTokens}</span>/
              {MAX_TOKENS}
            </span>
            <span>
              {t('comicDrama.promptWorkbench.chars', '字符')}: {posChars}
            </span>
            <span>
              {t('comicDrama.promptWorkbench.paragraphs', '段落数')}: {posParagraphs}
            </span>
          </div>
        </div>

        {/* Negative prompt */}
        <div className="flex flex-1 flex-col">
          <div className="border-b px-3 py-1">
            <span className="font-medium text-gray-700 text-xs">
              {t('comicDrama.promptWorkbench.negative', '负面提示词')}
            </span>
          </div>
          <textarea
            className="flex-1 resize-none p-3 font-mono text-xs outline-none"
            value={negative}
            onChange={(e) => handleNegativeChange(e.target.value)}
            placeholder={t('comicDrama.promptWorkbench.negativePlaceholder', '输入负面提示词...')}
          />

          {/* Quick negative tags */}
          <div className="max-h-36 overflow-y-auto border-t p-2">
            {NEGATIVE_CATEGORIES.map((cat) => (
              <div key={cat.key} className="mb-2">
                <span className="mb-1 block font-medium text-gray-500 text-xs">{cat.label}</span>
                <div className="flex flex-wrap gap-1">
                  {cat.tags.map((tag) => {
                    const isActive = negative
                      .toLowerCase()
                      .split(',')
                      .map((s) => s.trim())
                      .includes(tag.toLowerCase())
                    return (
                      <button
                        key={tag}
                        className={`rounded px-2 py-0.5 text-xs transition-colors ${
                          isActive
                            ? 'border border-red-300 bg-red-100 text-red-700'
                            : 'border border-transparent bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                        onClick={() => toggleNegTag(tag)}>
                        {tag}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Analysis panel (collapsible) */}
      <div className="border-t">
        <button
          className="flex w-full items-center justify-between px-3 py-2 font-medium text-gray-600 text-xs hover:bg-gray-50"
          onClick={() => setShowAnalysis(!showAnalysis)}>
          {t('comicDrama.promptWorkbench.analysis', 'Prompt 分析')}
          <ChevronDown className={`h-3 w-3 transition-transform ${showAnalysis ? 'rotate-180' : ''}`} />
        </button>
        {showAnalysis && (
          <div className="space-y-2 px-3 pb-3">
            {/* Token usage */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-600">{t('comicDrama.promptWorkbench.tokenUsage', 'Token 使用量')}</span>
                <span className={posTokens + negTokens > MAX_TOKENS * 2 ? 'text-red-500' : 'text-green-600'}>
                  {posTokens + negTokens} / {MAX_TOKENS * 2}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                <div
                  className={`h-full rounded-full transition-all ${
                    posTokens + negTokens > MAX_TOKENS * 2 ? 'bg-red-500' : 'bg-blue-500'
                  }`}
                  style={{ width: `${Math.min(100, ((posTokens + negTokens) / (MAX_TOKENS * 2)) * 100)}%` }}
                />
              </div>
            </div>

            {/* Conflict detection */}
            {conflicts.length > 0 && (
              <div className="rounded bg-yellow-50 p-2 text-xs text-yellow-700">
                {t('comicDrama.promptWorkbench.conflict', '冲突检测')}: {conflicts.join(', ')}
              </div>
            )}

            {/* Optimization suggestions placeholder */}
            <div className="text-gray-400 text-xs italic">
              {t('comicDrama.promptWorkbench.optimizeHint', '优化建议将在输入提示词后由 AI 生成')}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default PromptWorkbench
export type { PromptWorkbenchProps }
