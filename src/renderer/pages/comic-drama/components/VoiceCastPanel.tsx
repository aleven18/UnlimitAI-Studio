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
  Tooltip
} from '@cherrystudio/ui'
import { ChevronDown, ChevronRight, Mic, Music, Play, Sparkles, Volume2 } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Voice presets
const VOICE_PRESETS = [
  '温柔女声',
  '元气少女',
  '成熟女性',
  '冷酷女声',
  '萝莉音',
  '磁性男声',
  '少年音',
  '热血男声',
  '沉稳大叔',
  '清冷男声',
  '中性音',
  '旁白'
]

const EMOTIONS = ['neutral', 'happy', 'sad', 'angry', 'whisper', 'shout'] as const

const AMBIENT_SOUNDS = [
  '城市街道',
  '森林鸟鸣',
  '海浪',
  '雨声',
  '咖啡馆',
  '图书馆',
  '暴风雨',
  '教室',
  '游乐园',
  '深夜',
  '火车站',
  '溪流',
  '风声',
  '集市',
  '空旷回声'
]

const ACTION_SOUNDS = ['拳击', '门关', '玻璃碎', '脚步', '奔跑', '倒地', '拍桌', '爆炸', '电话铃', '警笛']

interface VoiceBinding {
  characterId: string
  characterName: string
  avatarColor: string
  voice: string
  volume: number
}

interface VoiceCastParams {
  pitch: number
  speed: number
  volume: number
  emotion: string
}

interface DialogueEntry {
  id: string
  index: number
  character: string
  line: string
  emotion: string
  speed: number
  pauseMs: number
}

const DEFAULT_BINDINGS: VoiceBinding[] = [
  { characterId: 'c1', characterName: '小明', avatarColor: '#3B82F6', voice: '少年音', volume: 80 },
  { characterId: 'c2', characterName: '小红', avatarColor: '#EC4899', voice: '元气少女', volume: 75 },
  { characterId: 'c3', characterName: '老师', avatarColor: '#8B5CF6', voice: '沉稳大叔', volume: 70 },
  { characterId: 'c4', characterName: '旁白', avatarColor: '#6B7280', voice: '旁白', volume: 60 }
]

const DEFAULT_DIALOGUES: DialogueEntry[] = [
  {
    id: 'd1',
    index: 1,
    character: '小明',
    line: '你好！我叫小明，今天刚转学过来。',
    emotion: 'happy',
    speed: 1.0,
    pauseMs: 300
  },
  {
    id: 'd2',
    index: 2,
    character: '小红',
    line: '欢迎你！我是小红，有什么不懂的可以问我。',
    emotion: 'happy',
    speed: 1.0,
    pauseMs: 200
  },
  {
    id: 'd3',
    index: 3,
    character: '小明',
    line: '谢谢！这里的氛围真好。',
    emotion: 'neutral',
    speed: 0.9,
    pauseMs: 500
  },
  {
    id: 'd4',
    index: 4,
    character: '老师',
    line: '好了同学们，安静一下，开始上课。',
    emotion: 'neutral',
    speed: 0.8,
    pauseMs: 400
  },
  {
    id: 'd5',
    index: 5,
    character: '旁白',
    line: '就这样，新的故事开始了。',
    emotion: 'neutral',
    speed: 0.7,
    pauseMs: 800
  }
]

interface VoiceCastPanelProps {
  bindings?: VoiceBinding[]
  onBindingsChange?: (bindings: VoiceBinding[]) => void
  dialogues?: DialogueEntry[]
  onGenerateAll?: () => void
}

const VoiceCastPanel: FC<VoiceCastPanelProps> = ({
  bindings: extBindings,
  onBindingsChange,
  dialogues: extDialogues,
  onGenerateAll
}) => {
  const { t } = useTranslation()
  const [bindings, setBindings] = useState<VoiceBinding[]>(extBindings ?? DEFAULT_BINDINGS)
  const [dialogues, setDialogues] = useState<DialogueEntry[]>(extDialogues ?? DEFAULT_DIALOGUES)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    editor: false,
    script: false,
    sfx: false
  })
  const [editingBinding, setEditingBinding] = useState<string | null>(null)
  const [voiceParams, setVoiceParams] = useState<VoiceCastParams>({
    pitch: 0,
    speed: 1.0,
    volume: 80,
    emotion: 'neutral'
  })
  const [generateProgress, setGenerateProgress] = useState(0)
  const [isGenerating, setIsGenerating] = useState(false)
  const [selectedAmbient, setSelectedAmbient] = useState<string>('')
  const [selectedAction, setSelectedAction] = useState<string>('')

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const updateBinding = useCallback(
    (id: string, patch: Partial<VoiceBinding>) => {
      const next = bindings.map((b) => (b.characterId === id ? { ...b, ...patch } : b))
      setBindings(next)
      onBindingsChange?.(next)
    },
    [bindings, onBindingsChange]
  )

  const updateDialogue = useCallback((id: string, patch: Partial<DialogueEntry>) => {
    setDialogues((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)))
  }, [])

  const handleAutoAssign = () => {
    // Simulated AI voice assignment
    const assignments: Record<string, string> = {
      小明: '少年音',
      小红: '元气少女',
      老师: '沉稳大叔',
      旁白: '旁白'
    }
    const next = bindings.map((b) => ({
      ...b,
      voice: assignments[b.characterName] || b.voice
    }))
    setBindings(next)
    onBindingsChange?.(next)
  }

  const handleGenerateAll = () => {
    setIsGenerating(true)
    setGenerateProgress(0)
    const interval = setInterval(() => {
      setGenerateProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval)
          setIsGenerating(false)
          return 100
        }
        return prev + 10
      })
    }, 300)
    onGenerateAll?.()
  }

  // Calculate total duration estimate
  const totalDuration = dialogues.reduce((sum, d) => {
    const charCount = d.line.length
    const baseDuration = (charCount / 5) * 1000 // ~5 chars/sec at speed 1.0
    return sum + baseDuration / d.speed + d.pauseMs
  }, 0)

  const SectionHeader = ({
    icon: Icon,
    label,
    sectionKey,
    badge
  }: {
    icon: typeof Mic
    label: string
    sectionKey: string
    badge?: string
  }) => (
    <button
      className="flex w-full items-center gap-2 px-4 py-2 text-left hover:bg-gray-50"
      onClick={() => toggleSection(sectionKey)}>
      {expandedSections[sectionKey] ? (
        <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
      ) : (
        <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
      )}
      <Icon className="h-3.5 w-3.5 text-blue-500" />
      <span className="font-medium text-gray-700 text-xs">{label}</span>
      {badge && <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] text-blue-600">{badge}</span>}
    </button>
  )

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Character-Voice bindings */}
      <div>
        <div className="flex items-center justify-between border-b px-4 py-2">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-blue-500" />
            <span className="font-semibold text-gray-700 text-xs">
              {t('comicDrama.voiceCast.characterVoices', '角色声线绑定')}
            </span>
          </div>
          <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={handleAutoAssign}>
            <Sparkles className="mr-1 h-3 w-3" />
            {t('comicDrama.voiceCast.autoAssign', '自动分配声线')}
          </Button>
        </div>
        <div className="divide-y">
          {bindings.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground text-sm">
              {t('comicDrama.voiceCast.noBindings', '暂无角色绑定，请先创建角色')}
            </div>
          ) : (
            bindings.map((binding) => (
              <div key={binding.characterId} className="flex items-center gap-2 px-4 py-2">
                {/* Avatar */}
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-full font-bold text-[10px] text-white"
                  style={{ backgroundColor: binding.avatarColor }}>
                  {binding.characterName[0]}
                </div>
                <span className="w-14 text-gray-700 text-xs">{binding.characterName}</span>
                <Select value={binding.voice} onValueChange={(v) => updateBinding(binding.characterId, { voice: v })}>
                  <SelectTrigger className="h-6 w-24 text-[10px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VOICE_PRESETS.map((vp) => (
                      <SelectItem key={vp} value={vp}>
                        {vp}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Tooltip content={t('comicDrama.voiceCast.preview', '试听')}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => setEditingBinding(binding.characterId)}>
                    <Play className="h-3 w-3" />
                  </Button>
                </Tooltip>
                <div className="flex flex-1 items-center gap-1">
                  <Slider
                    value={[binding.volume]}
                    onValueChange={([v]) => updateBinding(binding.characterId, { volume: v })}
                    min={0}
                    max={100}
                    step={1}
                  />
                  <Input
                    type="number"
                    className="h-5 w-10 text-[10px]"
                    value={binding.volume}
                    min={0}
                    max={100}
                    onChange={(e) => updateBinding(binding.characterId, { volume: Number(e.target.value) })}
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Voice Editor (collapsible) */}
      <div className="border-t">
        <SectionHeader icon={Mic} label={t('comicDrama.voiceCast.voiceEditor', '声线编辑器')} sectionKey="editor" />
        {expandedSections.editor && (
          <div className="space-y-2 border-t bg-gray-50 px-4 py-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] text-gray-500">{t('comicDrama.voiceCast.pitch', '音调')}</label>
                <Input
                  type="number"
                  className="h-5 w-12 text-[10px]"
                  value={voiceParams.pitch}
                  min={-12}
                  max={12}
                  onChange={(e) => setVoiceParams((p) => ({ ...p, pitch: Number(e.target.value) }))}
                />
              </div>
              <Slider
                value={[voiceParams.pitch + 12]}
                onValueChange={([v]) => setVoiceParams((p) => ({ ...p, pitch: v - 12 }))}
                min={0}
                max={24}
                step={1}
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] text-gray-500">{t('comicDrama.voiceCast.speed', '语速')}</label>
                <Input
                  type="number"
                  className="h-5 w-12 text-[10px]"
                  value={voiceParams.speed}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  onChange={(e) => setVoiceParams((p) => ({ ...p, speed: Number(e.target.value) }))}
                />
              </div>
              <Slider
                value={[voiceParams.speed * 100]}
                onValueChange={([v]) => setVoiceParams((p) => ({ ...p, speed: v / 100 }))}
                min={50}
                max={200}
                step={10}
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] text-gray-500">{t('comicDrama.voiceCast.volume', '音量')}</label>
                <Input
                  type="number"
                  className="h-5 w-12 text-[10px]"
                  value={voiceParams.volume}
                  min={0}
                  max={100}
                  onChange={(e) => setVoiceParams((p) => ({ ...p, volume: Number(e.target.value) }))}
                />
              </div>
              <Slider
                value={[voiceParams.volume]}
                onValueChange={([v]) => setVoiceParams((p) => ({ ...p, volume: v }))}
                min={0}
                max={100}
                step={1}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-gray-500">{t('comicDrama.voiceCast.emotion', '情感')}</label>
              <Select value={voiceParams.emotion} onValueChange={(v) => setVoiceParams((p) => ({ ...p, emotion: v }))}>
                <SelectTrigger className="h-6 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EMOTIONS.map((em) => (
                    <SelectItem key={em} value={em}>
                      {t(`comicDrama.voiceCast.emotion_${em}`, em)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" size="sm" className="h-6 w-full text-[10px]">
              <Play className="mr-1 h-3 w-3" />
              {t('comicDrama.voiceCast.previewSample', '试听（3秒样本）')}
            </Button>
          </div>
        )}
      </div>

      {/* Dialogue Script Preview (collapsible) */}
      <div className="border-t">
        <SectionHeader
          icon={Music}
          label={t('comicDrama.voiceCast.dialogueScript', '配音脚本预览')}
          sectionKey="script"
          badge={`${dialogues.length} 条`}
        />
        {expandedSections.script && (
          <div className="border-t">
            {/* Table header */}
            <div className="grid grid-cols-[2rem_3.5rem_1fr_3.5rem_3rem_3rem] gap-1 bg-gray-50 px-3 py-1 font-medium text-[9px] text-gray-500">
              <span>#</span>
              <span>{t('comicDrama.voiceCast.character', '角色')}</span>
              <span>{t('comicDrama.voiceCast.line', '台词')}</span>
              <span>{t('comicDrama.voiceCast.emotion_short', '情感')}</span>
              <span>{t('comicDrama.voiceCast.speed_short', '语速')}</span>
              <span>{t('comicDrama.voiceCast.pause', '停顿')}</span>
            </div>
            {/* Table body */}
            {dialogues.map((d) => (
              <div
                key={d.id}
                className="grid grid-cols-[2rem_3.5rem_1fr_3.5rem_3rem_3rem] gap-1 border-t px-3 py-1 text-[10px]">
                <span className="text-gray-400">{d.index}</span>
                <span className="font-medium text-gray-700">{d.character}</span>
                <span className="truncate text-gray-600">{d.line}</span>
                <Select value={d.emotion} onValueChange={(v) => updateDialogue(d.id, { emotion: v })}>
                  <SelectTrigger className="h-5 text-[9px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EMOTIONS.map((em) => (
                      <SelectItem key={em} value={em}>
                        {t(`comicDrama.voiceCast.emotion_${em}`, em)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  className="h-5 text-[9px]"
                  value={d.speed}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  onChange={(e) => updateDialogue(d.id, { speed: Number(e.target.value) })}
                />
                <Input
                  type="number"
                  className="h-5 text-[9px]"
                  value={d.pauseMs}
                  min={0}
                  max={3000}
                  step={50}
                  onChange={(e) => updateDialogue(d.id, { pauseMs: Number(e.target.value) })}
                />
              </div>
            ))}
            {/* Generate all */}
            <div className="border-t px-3 py-2">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] text-gray-500">
                  {t('comicDrama.voiceCast.estimatedDuration', '预计总时长')}：{(totalDuration / 1000).toFixed(1)}s
                </span>
              </div>
              <Button
                variant="default"
                size="sm"
                className="h-7 w-full text-[10px]"
                onClick={handleGenerateAll}
                disabled={isGenerating}>
                {isGenerating
                  ? `${t('comicDrama.voiceCast.generating', '生成中')}... ${generateProgress}%`
                  : t('comicDrama.voiceCast.generateAll', '生成全部配音')}
              </Button>
              {isGenerating && (
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-200">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all"
                    style={{ width: `${generateProgress}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Sound Effects (collapsible) */}
      <div className="border-t">
        <SectionHeader icon={Music} label={t('comicDrama.voiceCast.soundEffects', '音效')} sectionKey="sfx" />
        {expandedSections.sfx && (
          <div className="space-y-3 border-t px-4 py-3">
            {/* Ambient sounds */}
            <div>
              <label className="mb-1 block font-medium text-[10px] text-gray-500">
                {t('comicDrama.voiceCast.ambientSound', '环境音效')}
              </label>
              <div className="flex flex-wrap gap-1">
                {AMBIENT_SOUNDS.map((s) => (
                  <Button
                    key={s}
                    variant={selectedAmbient === s ? 'default' : 'outline'}
                    size="sm"
                    className="h-5 text-[9px]"
                    onClick={() => setSelectedAmbient(selectedAmbient === s ? '' : s)}>
                    {s}
                  </Button>
                ))}
              </div>
            </div>
            {/* Action sounds */}
            <div>
              <label className="mb-1 block font-medium text-[10px] text-gray-500">
                {t('comicDrama.voiceCast.actionSound', '动作音效')}
              </label>
              <div className="flex flex-wrap gap-1">
                {ACTION_SOUNDS.map((s) => (
                  <Button
                    key={s}
                    variant={selectedAction === s ? 'default' : 'outline'}
                    size="sm"
                    className="h-5 text-[9px]"
                    onClick={() => setSelectedAction(selectedAction === s ? '' : s)}>
                    {s}
                  </Button>
                ))}
              </div>
            </div>
            {/* Controls */}
            {(selectedAmbient || selectedAction) && (
              <div className="space-y-1.5 rounded bg-gray-50 p-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] text-gray-500">{t('comicDrama.voiceCast.sfxVolume', '音量')}</label>
                  <Slider className="w-32" value={[70]} onValueChange={() => {}} min={0} max={100} step={1} />
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-[10px] text-gray-500">{t('comicDrama.voiceCast.sfxLoop', '循环')}</label>
                  <Switch checked onCheckedChange={() => {}} />
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-[10px] text-gray-500">{t('comicDrama.voiceCast.sfxFade', '淡入淡出')}</label>
                  <Switch checked onCheckedChange={() => {}} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default VoiceCastPanel
export type { VoiceCastPanelProps, VoiceBinding, VoiceCastParams, DialogueEntry }
