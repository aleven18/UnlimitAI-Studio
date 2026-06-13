import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip
} from '@cherrystudio/ui'
import { AlertTriangle, ArrowRightLeft, Check, Clock, Download, Languages, Upload } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Supported target languages
const TARGET_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
  { code: 'ar', label: 'العربية' },
  { code: 'zh-tw', label: '繁體中文' }
]

const SOURCE_LANGUAGES = [{ code: 'auto', label: '自动检测' }, { code: 'zh', label: '简体中文' }, ...TARGET_LANGUAGES]

type TranslationStatus = 'done' | 'translating' | 'pending' | 'overflow'

interface TranslationEntry {
  id: string
  panelIndex: number
  bubblePosition: string
  sourceText: string
  targetText: string
  status: TranslationStatus
  overflowExpansion?: string
  culturalWarning?: string
}

const MOCK_ENTRIES: TranslationEntry[] = [
  {
    id: 't1',
    panelIndex: 1,
    bubblePosition: 'top-left',
    sourceText: '你好！我叫小明，今天刚转学过来。',
    targetText: "Hi! I'm Xiaoming, I just transferred here today.",
    status: 'done'
  },
  {
    id: 't2',
    panelIndex: 1,
    bubblePosition: 'bottom-right',
    sourceText: '欢迎你！我是小红，有什么不懂的可以问我。',
    targetText: "Welcome! I'm Xiaohong, feel free to ask me anything.",
    status: 'done'
  },
  {
    id: 't3',
    panelIndex: 2,
    bubblePosition: 'center',
    sourceText: '谢谢！这里的氛围真好。',
    targetText: 'Thanks! The atmosphere here is really nice.',
    status: 'done',
    overflowExpansion: '+180%'
  },
  {
    id: 't4',
    panelIndex: 3,
    bubblePosition: 'left',
    sourceText: '好了同学们，安静一下，开始上课。',
    targetText: '',
    status: 'translating'
  },
  {
    id: 't5',
    panelIndex: 3,
    bubblePosition: 'right',
    sourceText: '就这样，新的故事开始了。',
    targetText: '',
    status: 'pending'
  },
  {
    id: 't6',
    panelIndex: 4,
    bubblePosition: 'top',
    sourceText: '这道题答案是四十二，你们知道为什么吗？',
    targetText: '',
    status: 'pending'
  },
  {
    id: 't7',
    panelIndex: 5,
    bubblePosition: 'bottom',
    sourceText: '我知道！因为宇宙的终极答案！',
    targetText: '',
    status: 'overflow'
  },
  {
    id: 't8',
    panelIndex: 6,
    bubblePosition: 'center',
    sourceText: '你小子倒是挺有想象力的嘛哈哈哈！',
    targetText: "You've got quite an imagination hahaha!",
    status: 'done',
    culturalWarning: '「你小子」为口语化表达，正式场景建议替换'
  }
]

interface TranslationWorkbenchProps {
  entries?: TranslationEntry[]
  onEntriesChange?: (entries: TranslationEntry[]) => void
}

const TranslationWorkbench: FC<TranslationWorkbenchProps> = ({ entries: extEntries, onEntriesChange }) => {
  const { t } = useTranslation()
  const [entries, setEntries] = useState<TranslationEntry[]>(extEntries ?? MOCK_ENTRIES)
  const [sourceLang, setSourceLang] = useState('auto')
  const [targetLang, setTargetLang] = useState('en')
  const [translationMode, setTranslationMode] = useState('page')
  const [selectedEntry, setSelectedEntry] = useState<string | null>(null)
  const [showLayoutAdapt, setShowLayoutAdapt] = useState(false)
  const [autoAdjustBubbles, setAutoAdjustBubbles] = useState(true)
  const [rtlLayout, setRtlLayout] = useState(false)

  const updateEntry = useCallback(
    (id: string, patch: Partial<TranslationEntry>) => {
      const next = entries.map((e) => (e.id === id ? { ...e, ...patch } : e))
      setEntries(next)
      onEntriesChange?.(next)
    },
    [entries, onEntriesChange]
  )

  const swapLanguages = () => {
    const tmp = sourceLang
    setSourceLang(targetLang === 'auto' ? 'zh' : targetLang)
    setTargetLang(tmp === 'auto' ? 'zh' : tmp)
  }

  const statusIcon = (status: TranslationStatus) => {
    switch (status) {
      case 'done':
        return <span className="text-green-500">✅</span>
      case 'translating':
        return <span className="text-blue-500">⏳</span>
      case 'pending':
        return <span className="text-gray-400">❌</span>
      case 'overflow':
        return <span className="text-amber-500">⚠️</span>
    }
  }

  const stats = {
    done: entries.filter((e) => e.status === 'done').length,
    translating: entries.filter((e) => e.status === 'translating').length,
    pending: entries.filter((e) => e.status === 'pending').length,
    overflow: entries.filter((e) => e.status === 'overflow').length,
    culturalWarnings: entries.filter((e) => e.culturalWarning).length
  }

  return (
    <div className="flex h-full flex-col">
      {/* Language selection bar */}
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <Languages className="h-4 w-4 text-blue-500" />
        <Select value={sourceLang} onValueChange={setSourceLang}>
          <SelectTrigger className="h-7 w-28 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SOURCE_LANGUAGES.map((l) => (
              <SelectItem key={l.code} value={l.code}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={swapLanguages}>
          <ArrowRightLeft className="h-3 w-3" />
        </Button>
        <Select value={targetLang} onValueChange={setTargetLang}>
          <SelectTrigger className="h-7 w-28 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TARGET_LANGUAGES.map((l) => (
              <SelectItem key={l.code} value={l.code}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-1">
          <Tooltip content={t('comicDrama.translation.import', '导入')}>
            <Button variant="ghost" size="icon" className="h-6 w-6">
              <Upload className="h-3 w-3" />
            </Button>
          </Tooltip>
          <Tooltip content={t('comicDrama.translation.export', '导出')}>
            <Button variant="ghost" size="icon" className="h-6 w-6">
              <Download className="h-3 w-3" />
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Translation mode tabs */}
      <Tabs value={translationMode} onValueChange={setTranslationMode}>
        <TabsList className="mx-4 mt-2 w-auto">
          <TabsTrigger value="page" className="text-[10px]">
            {t('comicDrama.translation.modePage', '逐页翻译')}
          </TabsTrigger>
          <TabsTrigger value="batch" className="text-[10px]">
            {t('comicDrama.translation.modeBatch', '批量翻译')}
          </TabsTrigger>
          <TabsTrigger value="dialogue" className="text-[10px]">
            {t('comicDrama.translation.modeDialogue', '仅对话')}
          </TabsTrigger>
          <TabsTrigger value="all" className="text-[10px]">
            {t('comicDrama.translation.modeAll', '全部文字')}
          </TabsTrigger>
        </TabsList>

        {/* Stats bar */}
        <div className="mx-4 mt-2 flex gap-3 text-[10px] text-gray-500">
          <span>
            {statusIcon('done')} {stats.done} {t('comicDrama.translation.done', '已翻译')}
          </span>
          <span>
            {statusIcon('translating')} {stats.translating} {t('comicDrama.translation.translating', '翻译中')}
          </span>
          <span>
            {statusIcon('pending')} {stats.pending} {t('comicDrama.translation.pending', '待翻译')}
          </span>
          <span>
            {statusIcon('overflow')} {stats.overflow} {t('comicDrama.translation.overflow', '溢出')}
          </span>
        </div>

        {['page', 'batch', 'dialogue', 'all'].map((mode) => (
          <TabsContent key={mode} value={mode} className="mt-2 flex-1 overflow-hidden">
            <div className="flex h-full">
              {/* Source column */}
              <div className="flex-1 overflow-y-auto border-r">
                <div className="sticky top-0 border-b bg-gray-50 px-3 py-1 font-medium text-[10px] text-gray-500">
                  {t('comicDrama.translation.sourceColumn', '原文')}
                </div>
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className={`flex cursor-pointer items-start gap-2 border-b px-3 py-2 text-xs transition-colors hover:bg-blue-50 ${
                      selectedEntry === entry.id ? 'bg-blue-50' : ''
                    }`}
                    onClick={() => setSelectedEntry(entry.id)}>
                    <span className="flex-shrink-0 rounded bg-gray-200 px-1 py-0.5 text-[9px] text-gray-500">
                      P{entry.panelIndex}
                    </span>
                    <div className="flex-1">
                      <span className="text-[9px] text-gray-400">{entry.bubblePosition}</span>
                      <p className="mt-0.5 text-gray-700">{entry.sourceText}</p>
                    </div>
                    <span className="flex-shrink-0">{statusIcon(entry.status)}</span>
                  </div>
                ))}
              </div>

              {/* Target column */}
              <div className="flex-1 overflow-y-auto">
                <div className="sticky top-0 border-b bg-gray-50 px-3 py-1 font-medium text-[10px] text-gray-500">
                  {t('comicDrama.translation.targetColumn', '译文')}
                </div>
                {entries.map((entry) => (
                  <div key={entry.id} className="border-b px-3 py-2">
                    <div className="flex items-center gap-1">
                      {entry.overflowExpansion && (
                        <Tooltip content={t('comicDrama.translation.expansionRate', '膨胀率')}>
                          <span className="rounded bg-amber-100 px-1 text-[9px] text-amber-700">
                            {entry.overflowExpansion}
                          </span>
                        </Tooltip>
                      )}
                      {entry.culturalWarning && (
                        <Tooltip content={entry.culturalWarning}>
                          <span className="text-amber-500">
                            <AlertTriangle className="h-3 w-3" />
                          </span>
                        </Tooltip>
                      )}
                    </div>
                    <textarea
                      className="mt-0.5 w-full resize-none rounded border border-gray-200 bg-white p-1 text-xs focus:border-blue-400 focus:outline-none"
                      rows={2}
                      value={entry.targetText}
                      placeholder={
                        entry.status === 'pending' ? t('comicDrama.translation.pendingHint', '等待翻译...') : ''
                      }
                      onChange={(e) =>
                        updateEntry(entry.id, {
                          targetText: e.target.value,
                          status: e.target.value ? 'done' : entry.status
                        })
                      }
                    />
                    {entry.culturalWarning && selectedEntry === entry.id && (
                      <div className="mt-1 flex items-start gap-1 rounded bg-amber-50 p-1.5">
                        <AlertTriangle className="mt-0.5 h-3 w-3 flex-shrink-0 text-amber-500" />
                        <div>
                          <span className="font-medium text-[9px] text-amber-700">
                            {t('comicDrama.translation.culturalWarning', '文化检查')}
                          </span>
                          <p className="text-[9px] text-amber-600">{entry.culturalWarning}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {/* Layout adaptation (bottom collapsible) */}
      <div className="border-t">
        <button
          className="flex w-full items-center gap-2 px-4 py-2 text-left hover:bg-gray-50"
          onClick={() => setShowLayoutAdapt(!showLayoutAdapt)}>
          <Languages className="h-3.5 w-3.5 text-blue-500" />
          <span className="font-medium text-gray-700 text-xs">
            {t('comicDrama.translation.layoutAdaptation', '排版适配')}
          </span>
        </button>
        {showLayoutAdapt && (
          <div className="space-y-2 border-t bg-gray-50 px-4 py-3">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-gray-500">
                {t('comicDrama.translation.autoAdjustBubbles', '自动调整气泡')}
              </label>
              <Switch checked={autoAdjustBubbles} onCheckedChange={setAutoAdjustBubbles} />
            </div>
            {stats.overflow > 0 && (
              <div className="rounded bg-amber-50 p-2">
                <div className="flex items-center gap-1 font-medium text-[10px] text-amber-700">
                  <AlertTriangle className="h-3 w-3" />
                  {t('comicDrama.translation.overflowDetected', '溢出检测')}：{stats.overflow}{' '}
                  {t('comicDrama.translation.overflowCount', '处可能溢出')}
                </div>
                <Button variant="outline" size="sm" className="mt-1 h-5 text-[10px]">
                  {t('comicDrama.translation.fixOverflow', '自动调整气泡大小')}
                </Button>
              </div>
            )}
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-gray-500">
                {t('comicDrama.translation.rtlLayout', 'RTL 布局（阿拉伯语）')}
              </label>
              <Switch checked={rtlLayout} onCheckedChange={setRtlLayout} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default TranslationWorkbench
export type { TranslationWorkbenchProps, TranslationEntry, TranslationStatus }
