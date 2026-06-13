import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tooltip } from '@cherrystudio/ui'
import { ArrowLeftRight, ChevronLeft, ChevronRight, Download, GitCompare, RotateCcw, X } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Comparison modes
const COMPARE_MODES = ['side-by-side', 'overlay', 'slider'] as const

// Mock version data
interface VersionInfo {
  id: string
  label: string
  timestamp: string
  description: string
  tags: string[]
}

interface DiffLine {
  type: 'unchanged' | 'added' | 'deleted' | 'modified'
  leftContent?: string
  rightContent?: string
  lineNumber: number
}

interface PanelDiff {
  panelIndex: number
  changed: boolean
  thumbnailUrl?: string
}

const MOCK_VERSIONS: VersionInfo[] = [
  { id: 'v1', label: 'v1.0 初稿', timestamp: '2026-06-01 10:30', description: '初始剧本', tags: ['初稿'] },
  { id: 'v2', label: 'v1.1 修订', timestamp: '2026-06-03 14:20', description: '调整对话节奏', tags: ['修订'] },
  { id: 'v3', label: 'v1.2 角色', timestamp: '2026-06-05 09:15', description: '角色性格修改', tags: ['角色'] },
  { id: 'v4', label: 'v2.0 定稿', timestamp: '2026-06-07 16:45', description: '最终定稿版本', tags: ['定稿', '发布'] }
]

const MOCK_SCRIPT_DIFF: DiffLine[] = [
  { type: 'unchanged', leftContent: '第一幕：相遇', lineNumber: 1 },
  { type: 'unchanged', leftContent: '场景：学校走廊，午后', lineNumber: 2 },
  { type: 'deleted', leftContent: '角色A：你好，我叫小明。', lineNumber: 3 },
  { type: 'added', rightContent: '角色A：嘿！我叫小明，你好啊！', lineNumber: 3 },
  { type: 'unchanged', leftContent: '角色B：你好，欢迎来到我们学校。', lineNumber: 4 },
  {
    type: 'modified',
    leftContent: '角色A：谢谢，这里的氛围真好。',
    rightContent: '角色A：谢谢！这里的氛围真的很棒呢！',
    lineNumber: 5
  },
  { type: 'unchanged', leftContent: '（两人走向教室）', lineNumber: 6 },
  { type: 'added', rightContent: '角色B：对了，你也是转学生吗？', lineNumber: 7 },
  { type: 'unchanged', leftContent: '第二幕：冲突', lineNumber: 8 },
  { type: 'deleted', leftContent: '角色A：我不同意你的观点。', lineNumber: 9 }
]

interface VersionDiffProps {
  open?: boolean
  onClose?: () => void
  versions?: VersionInfo[]
}

const VersionDiff: FC<VersionDiffProps> = ({ open = true, onClose, versions = MOCK_VERSIONS }) => {
  const { t } = useTranslation()
  const [leftVersion, setLeftVersion] = useState(versions[versions.length - 2].id)
  const [rightVersion, setRightVersion] = useState(versions[versions.length - 1].id)
  const [compareMode, setCompareMode] = useState<string>('side-by-side')
  const [showRollbackConfirm, setShowRollbackConfirm] = useState(false)
  const [activeTab, setActiveTab] = useState<'script' | 'panels'>('script')

  // Mock panel diffs
  const panelDiffs: PanelDiff[] = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        panelIndex: i,
        changed: i === 2 || i === 4 || i === 7 || i === 9
      })),
    []
  )

  // Statistics
  const stats = useMemo(() => {
    const modified = MOCK_SCRIPT_DIFF.filter((d) => d.type === 'modified').length
    const added = MOCK_SCRIPT_DIFF.filter((d) => d.type === 'added').length
    const deleted = MOCK_SCRIPT_DIFF.filter((d) => d.type === 'deleted').length
    const changedPanels = panelDiffs.filter((p) => p.changed).length
    return { modified, added, deleted, changedPanels }
  }, [panelDiffs])

  const getDiffLineClass = (type: DiffLine['type'], side: 'left' | 'right') => {
    switch (type) {
      case 'added':
        return side === 'right' ? 'bg-green-50 border-l-2 border-green-400' : 'bg-gray-50 opacity-40'
      case 'deleted':
        return side === 'left' ? 'bg-red-50 border-l-2 border-red-400 line-through opacity-60' : 'bg-gray-50 opacity-40'
      case 'modified':
        return 'bg-amber-50 border-l-2 border-amber-400'
      default:
        return ''
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <GitCompare className="h-5 w-5 text-blue-500" />
          <span className="font-semibold text-gray-800 text-sm">{t('comicDrama.versionDiff.title', '版本对比')}</span>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Version selectors & controls */}
      <div className="flex items-center gap-3 border-b bg-gray-50 px-4 py-2">
        <Select value={leftVersion} onValueChange={setLeftVersion}>
          <SelectTrigger className="h-7 w-44 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {versions.map((v) => (
              <SelectItem key={v.id} value={v.id}>
                {v.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button variant="ghost" size="icon" className="h-7 w-7">
          <ArrowLeftRight className="h-3.5 w-3.5" />
        </Button>

        <Select value={rightVersion} onValueChange={setRightVersion}>
          <SelectTrigger className="h-7 w-44 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {versions.map((v) => (
              <SelectItem key={v.id} value={v.id}>
                {v.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="mx-2 h-4 w-px bg-gray-300" />

        {/* Compare mode toggle */}
        <div className="flex rounded-md border bg-white">
          {COMPARE_MODES.map((mode) => (
            <Tooltip key={mode} content={t(`comicDrama.versionDiff.mode_${mode}`, mode)}>
              <button
                className={`px-2.5 py-1 text-[10px] transition-colors ${
                  compareMode === mode ? 'bg-blue-500 text-white' : 'text-gray-600 hover:bg-gray-50'
                }`}
                onClick={() => setCompareMode(mode)}>
                {t(`comicDrama.versionDiff.mode_${mode}`, mode)}
              </button>
            </Tooltip>
          ))}
        </div>

        <div className="ml-auto flex gap-2">
          <Tooltip content={t('comicDrama.versionDiff.prevDiff', '上一处差异')}>
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
          <Tooltip content={t('comicDrama.versionDiff.nextDiff', '下一处差异')}>
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Version meta info */}
      <div className="flex border-b bg-gray-50/50">
        <div className="flex-1 px-4 py-2">
          {(() => {
            const v = versions.find((ver) => ver.id === leftVersion)
            return v ? (
              <div className="text-[10px] text-gray-500">
                <span className="font-medium text-gray-700">{v.label}</span> · {v.timestamp} · {v.description}
                {v.tags.map((tag) => (
                  <span key={tag} className="ml-1 rounded bg-gray-200 px-1 text-[9px]">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null
          })()}
        </div>
        <div className="flex-1 px-4 py-2">
          {(() => {
            const v = versions.find((ver) => ver.id === rightVersion)
            return v ? (
              <div className="text-[10px] text-gray-500">
                <span className="font-medium text-gray-700">{v.label}</span> · {v.timestamp} · {v.description}
                {v.tags.map((tag) => (
                  <span key={tag} className="ml-1 rounded bg-blue-100 px-1 text-[9px] text-blue-700">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null
          })()}
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex border-b">
        <button
          className={`px-4 py-2 font-medium text-xs transition-colors ${
            activeTab === 'script' ? 'border-blue-500 border-b-2 text-blue-600' : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('script')}>
          {t('comicDrama.versionDiff.scriptCompare', '剧本对比')}
        </button>
        <button
          className={`px-4 py-2 font-medium text-xs transition-colors ${
            activeTab === 'panels' ? 'border-blue-500 border-b-2 text-blue-600' : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('panels')}>
          {t('comicDrama.versionDiff.panelCompare', '分镜对比')}
        </button>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'script' ? (
          <div className="flex">
            {/* Left side */}
            <div className="flex-1 border-r">
              <div className="border-b bg-gray-50 px-3 py-1">
                <span className="font-medium text-[10px] text-gray-500">
                  {t('comicDrama.versionDiff.leftVersion', '旧版本')}
                </span>
              </div>
              {MOCK_SCRIPT_DIFF.map((line, i) => (
                <div
                  key={i}
                  className={`flex items-start border-gray-100 border-b px-3 py-1.5 text-xs ${getDiffLineClass(line.type, 'left')}`}>
                  <span className="mr-2 w-6 flex-shrink-0 text-right text-[10px] text-gray-400">{line.lineNumber}</span>
                  <span className="flex-1 leading-relaxed">{line.leftContent || ''}</span>
                </div>
              ))}
            </div>
            {/* Right side */}
            <div className="flex-1">
              <div className="border-b bg-gray-50 px-3 py-1">
                <span className="font-medium text-[10px] text-gray-500">
                  {t('comicDrama.versionDiff.rightVersion', '新版本')}
                </span>
              </div>
              {MOCK_SCRIPT_DIFF.map((line, i) => (
                <div
                  key={i}
                  className={`flex items-start border-gray-100 border-b px-3 py-1.5 text-xs ${getDiffLineClass(line.type, 'right')}`}>
                  <span className="mr-2 w-6 flex-shrink-0 text-right text-[10px] text-gray-400">{line.lineNumber}</span>
                  <span className="flex-1 leading-relaxed">{line.rightContent || line.leftContent || ''}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Panel comparison grid */
          <div className="p-4">
            <div className="grid grid-cols-6 gap-3">
              {panelDiffs.map((pd) => (
                <div
                  key={pd.panelIndex}
                  className={`relative rounded-lg border-2 bg-gray-100 p-2 ${
                    pd.changed ? 'border-red-400 shadow-md' : 'border-gray-200'
                  }`}>
                  <div className="aspect-square rounded bg-gray-200" />
                  <span className="mt-1 block text-center text-[10px] text-gray-500">
                    {t('comicDrama.versionDiff.panel', '分镜')} {pd.panelIndex + 1}
                  </span>
                  {pd.changed && (
                    <div className="absolute top-1 right-1 rounded-full bg-red-500 px-1.5 py-0.5 font-bold text-[8px] text-white">
                      CHANGED
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Statistics bar */}
      <div className="flex items-center gap-4 border-t bg-gray-50 px-4 py-2">
        <span className="text-[10px] text-gray-500">{t('comicDrama.versionDiff.stats', '变更统计')}:</span>
        <span className="text-[10px] text-amber-600">
          {stats.modified} {t('comicDrama.versionDiff.modified', '处修改')}
        </span>
        <span className="text-[10px] text-green-600">
          {stats.added} {t('comicDrama.versionDiff.added', '处新增')}
        </span>
        <span className="text-[10px] text-red-600">
          {stats.deleted} {t('comicDrama.versionDiff.deleted', '处删除')}
        </span>
        <span className="text-[10px] text-gray-400">|</span>
        <span className="text-[10px] text-gray-500">
          {stats.changedPanels} {t('comicDrama.versionDiff.panelsChanged', '个分镜变更')}
        </span>
      </div>

      {/* Bottom actions */}
      <div className="flex items-center justify-between border-t px-4 py-3">
        <div className="flex gap-2">
          <Button variant="destructive" size="sm" className="h-8 text-xs" onClick={() => setShowRollbackConfirm(true)}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            {t('comicDrama.versionDiff.rollback', '回滚到此版本')}
          </Button>
        </div>
        <Button variant="outline" size="sm" className="h-8 text-xs">
          <Download className="mr-1.5 h-3.5 w-3.5" />
          {t('comicDrama.versionDiff.exportReport', '导出差异报告')}
        </Button>
      </div>

      {/* Rollback confirmation overlay */}
      {showRollbackConfirm && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
          <div className="w-80 rounded-lg bg-white p-6 shadow-xl">
            <h3 className="mb-2 font-semibold text-gray-800 text-sm">
              {t('comicDrama.versionDiff.confirmRollback', '确认回滚')}
            </h3>
            <p className="mb-4 text-gray-600 text-xs">
              {t(
                'comicDrama.versionDiff.rollbackWarning',
                '回滚将丢弃当前版本之后的所有更改，此操作不可撤销。确定要继续吗？'
              )}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setShowRollbackConfirm(false)}>
                {t('comicDrama.versionDiff.cancel', '取消')}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setShowRollbackConfirm(false)}>
                {t('comicDrama.versionDiff.confirm', '确认回滚')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default VersionDiff
export type { VersionDiffProps, VersionInfo, DiffLine }
