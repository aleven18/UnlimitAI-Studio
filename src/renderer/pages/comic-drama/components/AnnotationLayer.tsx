import { Button, Input, Tooltip } from '@cherrystudio/ui'
import {
  ArrowDown,
  ArrowUp,
  Brush,
  Check,
  Download,
  MessageSquare,
  Mic,
  Move,
  Plus,
  Sparkles,
  SquareDashed,
  Trash2,
  Type,
  Upload,
  X
} from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Annotation types
type AnnotationType = 'rect' | 'arrow' | 'brush' | 'text' | 'voice'
type AnnotationStatus = 'resolved' | 'unresolved'
type CommentType = 'issue' | 'suggestion' | 'note'

interface Comment {
  id: string
  author: string
  content: string
  timestamp: string
}

interface Annotation {
  id: string
  type: AnnotationType
  commentType: CommentType
  status: AnnotationStatus
  label?: string
  // Position/geometry
  x: number
  y: number
  width?: number
  height?: number
  endX?: number
  endY?: number
  color: string
  text?: string
  // Comments thread
  comments: Comment[]
  aiSuggestion?: string
}

const TYPE_COLORS: Record<CommentType, string> = {
  issue: '#EF4444', // red
  suggestion: '#3B82F6', // blue
  note: '#22C55E' // green
}

const MOCK_ANNOTATIONS: Annotation[] = [
  {
    id: 'a1',
    type: 'rect',
    commentType: 'issue',
    status: 'unresolved',
    x: 50,
    y: 80,
    width: 120,
    height: 80,
    color: '#EF4444',
    comments: [{ id: 'c1', author: '编辑', content: '角色表情与剧本描述不符，需要修改', timestamp: '10:30' }],
    aiSuggestion: '建议将此区域表情调整为"惊讶"以匹配剧本中的台词"什么！"'
  },
  {
    id: 'a2',
    type: 'arrow',
    commentType: 'suggestion',
    status: 'unresolved',
    x: 200,
    y: 60,
    endX: 280,
    endY: 120,
    label: '构图调整',
    color: '#3B82F6',
    comments: [{ id: 'c2', author: '美术指导', content: '建议将焦点向右移动，增强视觉冲击力', timestamp: '11:15' }]
  },
  {
    id: 'a3',
    type: 'text',
    commentType: 'note',
    status: 'resolved',
    x: 300,
    y: 200,
    text: '参考色调 #2D3436',
    color: '#22C55E',
    comments: [{ id: 'c3', author: '色彩师', content: '已确认色调参考', timestamp: '09:45' }]
  },
  {
    id: 'a4',
    type: 'brush',
    commentType: 'issue',
    status: 'unresolved',
    x: 150,
    y: 150,
    endX: 220,
    endY: 180,
    color: '#EF4444',
    comments: [{ id: 'c4', author: 'QA', content: '此处有穿模问题', timestamp: '14:20' }]
  }
]

interface AnnotationLayerProps {
  annotations?: Annotation[]
  onAnnotationsChange?: (annotations: Annotation[]) => void
  canvasWidth?: number
  canvasHeight?: number
}

const AnnotationLayer: FC<AnnotationLayerProps> = ({
  annotations: extAnnotations,
  onAnnotationsChange,
  canvasWidth = 600,
  canvasHeight = 400
}) => {
  const { t } = useTranslation()
  const [annotations, setAnnotations] = useState<Annotation[]>(extAnnotations ?? MOCK_ANNOTATIONS)
  const [activeTool, setActiveTool] = useState<AnnotationType | 'select' | null>('select')
  const [selectedAnnotation, setSelectedAnnotation] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [showAiSuggestion, setShowAiSuggestion] = useState<string | null>(null)
  const [allExpanded, setAllExpanded] = useState(false)

  const updateAnnotations = useCallback(
    (next: Annotation[]) => {
      setAnnotations(next)
      onAnnotationsChange?.(next)
    },
    [onAnnotationsChange]
  )

  const stats = useMemo(
    () => ({
      unresolved: annotations.filter((a) => a.status === 'unresolved').length,
      resolved: annotations.filter((a) => a.status === 'resolved').length,
      total: annotations.length
    }),
    [annotations]
  )

  const selectedAnn = annotations.find((a) => a.id === selectedAnnotation)

  const addReply = (annotationId: string) => {
    if (!replyText.trim()) return
    const next = annotations.map((a) =>
      a.id === annotationId
        ? {
            ...a,
            comments: [
              ...a.comments,
              {
                id: `c-${Date.now()}`,
                author: '我',
                content: replyText,
                timestamp: new Date().toLocaleTimeString('zh', { hour: '2-digit', minute: '2-digit' })
              }
            ]
          }
        : a
    )
    updateAnnotations(next)
    setReplyText('')
  }

  const resolveAnnotation = (id: string) => {
    updateAnnotations(annotations.map((a) => (a.id === id ? { ...a, status: 'resolved' as AnnotationStatus } : a)))
  }

  const deleteAnnotation = (id: string) => {
    updateAnnotations(annotations.filter((a) => a.id !== id))
    if (selectedAnnotation === id) setSelectedAnnotation(null)
  }

  const tools: { key: AnnotationType | 'select'; icon: typeof SquareDashed; label: string }[] = [
    { key: 'select', icon: Move, label: t('comicDrama.annotation.select', '选择') },
    { key: 'rect', icon: SquareDashed, label: t('comicDrama.annotation.rect', '矩形') },
    { key: 'arrow', icon: ArrowUp, label: t('comicDrama.annotation.arrow', '箭头') },
    { key: 'brush', icon: Brush, label: t('comicDrama.annotation.brush', '画笔') },
    { key: 'text', icon: Type, label: t('comicDrama.annotation.text', '文字') },
    { key: 'voice', icon: Mic, label: t('comicDrama.annotation.voice', '语音标注') }
  ]

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-1 border-b px-3 py-1.5">
        {tools.map((tool) => (
          <Tooltip key={tool.key} content={tool.label}>
            <Button
              variant={activeTool === tool.key ? 'default' : 'ghost'}
              size="icon"
              className="h-7 w-7"
              onClick={() => setActiveTool(tool.key)}>
              <tool.icon className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
        ))}
        <div className="mx-1 h-4 w-px bg-gray-200" />
        <Tooltip content={t('comicDrama.annotation.delete', '删除选中')}>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            disabled={!selectedAnnotation}
            onClick={() => selectedAnnotation && deleteAnnotation(selectedAnnotation)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </Tooltip>
        <Tooltip
          content={
            allExpanded
              ? t('comicDrama.annotation.collapseAll', '全部折叠')
              : t('comicDrama.annotation.expandAll', '全部展开')
          }>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setAllExpanded(!allExpanded)}>
            {allExpanded ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
          </Button>
        </Tooltip>
      </div>

      {/* Canvas area with annotations overlay */}
      <div className="relative flex-1 overflow-hidden bg-gray-100" style={{ minHeight: canvasHeight }}>
        {/* Placeholder for actual canvas/content */}
        <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-xs">
          {t('comicDrama.annotation.canvasPlaceholder', '分镜内容区域')}
        </div>

        {/* Annotation overlays */}
        {annotations.map((ann) => {
          const isSelected = selectedAnnotation === ann.id
          const baseStyle: React.CSSProperties = { position: 'absolute', left: ann.x, top: ann.y }

          return (
            <div key={ann.id}>
              {ann.type === 'rect' && (
                <div
                  className={`cursor-pointer border-2 border-dashed ${isSelected ? 'ring-2 ring-blue-300' : ''}`}
                  style={{
                    ...baseStyle,
                    width: ann.width,
                    height: ann.height,
                    borderColor: ann.color
                  }}
                  onClick={() => setSelectedAnnotation(ann.id)}>
                  {/* Comment icon */}
                  <div
                    className="-right-2 -top-2 absolute flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: ann.color }}>
                    <MessageSquare className="h-3 w-3" />
                  </div>
                </div>
              )}

              {ann.type === 'arrow' && ann.endX !== undefined && ann.endY !== undefined && (
                <svg className="pointer-events-none absolute inset-0" style={{ width: '100%', height: '100%' }}>
                  <defs>
                    <marker id={`arrowhead-${ann.id}`} markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
                      <polygon points="0 0, 8 3, 0 6" fill={ann.color} />
                    </marker>
                  </defs>
                  <line
                    x1={ann.x}
                    y1={ann.y}
                    x2={ann.endX}
                    y2={ann.endY}
                    stroke={ann.color}
                    strokeWidth="2"
                    markerEnd={`url(#arrowhead-${ann.id})`}
                    className={isSelected ? 'pointer-events-auto cursor-pointer' : ''}
                    onClick={() => setSelectedAnnotation(ann.id)}
                  />
                </svg>
              )}

              {ann.type === 'brush' && ann.endX !== undefined && ann.endY !== undefined && (
                <svg className="pointer-events-none absolute inset-0" style={{ width: '100%', height: '100%' }}>
                  <line
                    x1={ann.x}
                    y1={ann.y}
                    x2={ann.endX}
                    y2={ann.endY}
                    stroke={ann.color}
                    strokeWidth="3"
                    strokeOpacity="0.5"
                    strokeLinecap="round"
                    className={isSelected ? 'pointer-events-auto cursor-pointer' : ''}
                    onClick={() => setSelectedAnnotation(ann.id)}
                  />
                </svg>
              )}

              {ann.type === 'text' && ann.text && (
                <div
                  className={`absolute cursor-pointer rounded bg-white/80 px-1.5 py-0.5 text-xs shadow-sm ${isSelected ? 'ring-2 ring-blue-300' : ''}`}
                  style={{ ...baseStyle, color: ann.color }}
                  onClick={() => setSelectedAnnotation(ann.id)}>
                  {ann.text}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Comment panel (right side) */}
      {selectedAnn && (
        <div className="w-64 overflow-y-auto border-l bg-white">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <div className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: selectedAnn.color }} />
              <span className="font-medium text-gray-700 text-xs">
                {t(`comicDrama.annotation.type_${selectedAnn.type}`, selectedAnn.type)}
              </span>
              <span
                className={`rounded px-1 py-0.5 text-[9px] ${
                  selectedAnn.status === 'resolved' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                }`}>
                {selectedAnn.status === 'resolved' ? '🟢' : '🔴'}
              </span>
            </div>
            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => setSelectedAnnotation(null)}>
              <X className="h-3 w-3" />
            </Button>
          </div>

          {/* Comments */}
          <div className="space-y-2 px-3 py-2">
            {selectedAnn.comments.map((comment) => (
              <div key={comment.id} className="rounded bg-gray-50 p-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[10px] text-gray-700">{comment.author}</span>
                  <span className="text-[9px] text-gray-400">{comment.timestamp}</span>
                </div>
                <p className="mt-0.5 text-[10px] text-gray-600">{comment.content}</p>
              </div>
            ))}

            {/* AI suggestion */}
            {selectedAnn.aiSuggestion && (
              <div className="rounded bg-amber-50 p-2">
                <div className="flex items-center gap-1 font-medium text-[10px] text-amber-700">
                  <Sparkles className="h-3 w-3" />
                  {t('comicDrama.annotation.aiSuggestion', 'AI 建议修复')}
                </div>
                <p className="mt-0.5 text-[10px] text-amber-600">{selectedAnn.aiSuggestion}</p>
              </div>
            )}
          </div>

          {/* Reply input */}
          <div className="border-t px-3 py-2">
            <div className="flex gap-1">
              <Input
                className="h-6 flex-1 text-[10px]"
                placeholder={t('comicDrama.annotation.replyPlaceholder', '输入回复...')}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addReply(selectedAnn.id)}
              />
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => addReply(selectedAnn.id)}>
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 border-t px-3 py-2">
            <Button
              variant="outline"
              size="sm"
              className="h-6 flex-1 text-[10px]"
              onClick={() => setShowAiSuggestion(selectedAnn.id)}>
              <Sparkles className="mr-1 h-3 w-3" />
              {t('comicDrama.annotation.aiFix', 'AI 建议修复')}
            </Button>
            <Button
              variant={selectedAnn.status === 'resolved' ? 'outline' : 'default'}
              size="sm"
              className="h-6 flex-1 text-[10px]"
              onClick={() => resolveAnnotation(selectedAnn.id)}>
              <Check className="mr-1 h-3 w-3" />
              {selectedAnn.status === 'resolved'
                ? t('comicDrama.annotation.resolved', '已解决')
                : t('comicDrama.annotation.markResolved', '标记已解决')}
            </Button>
          </div>
        </div>
      )}

      {/* Bottom stats */}
      <div className="flex items-center justify-between border-t px-4 py-1.5">
        <div className="flex gap-3 text-[10px] text-gray-500">
          <span>
            🔴 {stats.unresolved} {t('comicDrama.annotation.unresolved', '未解决')}
          </span>
          <span>
            🟢 {stats.resolved} {t('comicDrama.annotation.resolved', '已解决')}
          </span>
          <span>
            {t('comicDrama.annotation.total', '共')} {stats.total}
          </span>
        </div>
        <div className="flex gap-1">
          <Tooltip content={t('comicDrama.annotation.exportAnnotations', '导出标注')}>
            <Button variant="ghost" size="sm" className="h-6 text-[10px]">
              <Download className="mr-1 h-3 w-3" /> {t('comicDrama.annotation.export', '导出')}
            </Button>
          </Tooltip>
          <Tooltip content={t('comicDrama.annotation.importAnnotations', '导入标注')}>
            <Button variant="ghost" size="sm" className="h-6 text-[10px]">
              <Upload className="mr-1 h-3 w-3" /> {t('comicDrama.annotation.import', '导入')}
            </Button>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}

export default AnnotationLayer
export type { AnnotationLayerProps, Annotation, Comment, AnnotationType, CommentType }
