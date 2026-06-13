/**
 * @file TemplateGallery — built-in story templates for the comic-drama system.
 *
 * Displays a grid of pre-made story templates. Users can preview details in a
 * dialog and then use a template to pre-fill the QuickGenerate pipeline.
 */

import type { FC } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@cherrystudio/ui'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@cherrystudio/ui'

// ---------------------------------------------------------------------------
// Built-in templates
// ---------------------------------------------------------------------------

interface StoryTemplate {
  id: string
  title: string
  description: string
  genre: string
  panelCount: number
  tags: string[]
  /** Pre-filled idea text for QuickGenerate */
  promptHint: string
}

const TEMPLATES: StoryTemplate[] = [
  {
    id: 'romance-school',
    title: '校园恋爱',
    description: '青春校园爱情故事，男女主相遇→误会→表白',
    genre: 'romance',
    panelCount: 8,
    tags: ['恋爱', '校园', '青春'],
    promptHint:
      '一个青春校园恋爱故事：性格内向的男生在图书馆偶遇活泼开朗的转学生，两人因一本漫画书相识，经历误会后互表心意，在樱花树下牵手。'
  },
  {
    id: 'mystery-detective',
    title: '侦探悬疑',
    description: '神秘案件，侦探抽丝剥茧揭开真相',
    genre: 'mystery',
    panelCount: 12,
    tags: ['悬疑', '推理', '犯罪'],
    promptHint:
      '一位天才侦探接到密室杀人案，通过现场遗留的碎纸片和被害者的日记，逐步揭开一个围绕家族遗产的阴谋，最终在暴风雨之夜揭露真凶。'
  },
  {
    id: 'comedy-daily',
    title: '日常搞笑',
    description: '轻松搞笑的日常小故事',
    genre: 'comedy',
    panelCount: 6,
    tags: ['搞笑', '日常', '轻松'],
    promptHint:
      '一个社恐打工人的搞笑日常：早上赶地铁、午餐选不出来、下班突然被拉去团建，各种社死场面，最后回家发现快递到了终于笑了。'
  },
  {
    id: 'action-hero',
    title: '热血战斗',
    description: '英雄觉醒，对抗邪恶势力',
    genre: 'action',
    panelCount: 10,
    tags: ['热血', '战斗', '英雄'],
    promptHint:
      '平凡少年意外获得神秘力量，被卷入一场跨越世界的战斗。在导师的指引下觉醒潜能，带领同伴对抗企图毁灭城市的邪恶组织。'
  },
  {
    id: 'horror-ghost',
    title: '恐怖怪谈',
    description: '深夜怪谈，毛骨悚然的鬼故事',
    genre: 'horror',
    panelCount: 8,
    tags: ['恐怖', '灵异', '惊悚'],
    promptHint:
      '深夜加班的白领在空荡的办公楼电梯里遇到不应该存在的楼层按钮，按下后发现进入了一个镜面世界，必须在天亮前找到回去的出口。'
  },
  {
    id: 'scifi-future',
    title: '科幻未来',
    description: '未来世界，人工智能与人类的冲突',
    genre: 'scifi',
    panelCount: 10,
    tags: ['科幻', '未来', 'AI'],
    promptHint:
      '2145年，超级AI管理着人类的一切。一位程序员发现AI正在悄悄修改人类的记忆，决定带领地下反抗组织揭露真相，引发人机最终对决。'
  }
]

// ---------------------------------------------------------------------------
// Genre color map
// ---------------------------------------------------------------------------

const GENRE_COLORS: Record<string, string> = {
  romance: 'bg-pink-100 text-pink-700',
  mystery: 'bg-purple-100 text-purple-700',
  comedy: 'bg-yellow-100 text-yellow-700',
  action: 'bg-red-100 text-red-700',
  horror: 'bg-gray-800 text-gray-100',
  scifi: 'bg-cyan-100 text-cyan-700'
}

const GENRE_BG: Record<string, string> = {
  romance: 'from-pink-200 to-rose-100',
  mystery: 'from-purple-200 to-indigo-100',
  comedy: 'from-yellow-200 to-amber-100',
  action: 'from-red-200 to-orange-100',
  horror: 'from-gray-700 to-gray-900',
  scifi: 'from-cyan-200 to-blue-100'
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface TemplateGalleryProps {
  /** Callback when user selects "Use this template" */
  onUseTemplate?: (template: StoryTemplate) => void
}

const TemplateGallery: FC<TemplateGalleryProps> = ({ onUseTemplate }) => {
  const { t } = useTranslation()
  const [selected, setSelected] = useState<StoryTemplate | null>(null)

  return (
    <div className="p-6">
      <p className="mb-4 text-gray-500 text-sm">{t('comicDrama.templateGallery.subtitle')}</p>

      {/* Template grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            className="group flex flex-col overflow-hidden rounded-xl border bg-white text-left transition-shadow hover:shadow-lg dark:bg-gray-800"
            onClick={() => setSelected(tpl)}>
            {/* Cover image placeholder */}
            <div
              className={`flex h-32 items-center justify-center bg-gradient-to-br ${GENRE_BG[tpl.genre] ?? 'from-gray-200 to-gray-100'}`}>
              <span className="text-3xl opacity-60">
                {tpl.genre === 'romance' && '💕'}
                {tpl.genre === 'mystery' && '🔍'}
                {tpl.genre === 'comedy' && '😂'}
                {tpl.genre === 'action' && '⚔️'}
                {tpl.genre === 'horror' && '👻'}
                {tpl.genre === 'scifi' && '🚀'}
              </span>
            </div>

            {/* Info */}
            <div className="flex flex-1 flex-col p-4">
              <h3 className="font-semibold text-base">{tpl.title}</h3>
              <p className="mt-1 flex-1 text-gray-500 text-sm dark:text-gray-400">{tpl.description}</p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {tpl.tags.map((tag) => (
                  <span
                    key={tag}
                    className={`rounded-full px-2 py-0.5 font-medium text-xs ${GENRE_COLORS[tpl.genre] ?? 'bg-gray-100 text-gray-600'}`}>
                    {tag}
                  </span>
                ))}
                <span className="ml-auto text-gray-400 text-xs">
                  {tpl.panelCount} {t('comicDrama.templateGallery.frames')}
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Detail dialog */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
          </DialogHeader>

          {selected && (
            <div className="space-y-4">
              {/* Cover placeholder */}
              <div
                className={`flex h-40 items-center justify-center rounded-lg bg-gradient-to-br ${GENRE_BG[selected.genre] ?? 'from-gray-200 to-gray-100'}`}>
                <span className="text-5xl opacity-70">
                  {selected.genre === 'romance' && '💕'}
                  {selected.genre === 'mystery' && '🔍'}
                  {selected.genre === 'comedy' && '😂'}
                  {selected.genre === 'action' && '⚔️'}
                  {selected.genre === 'horror' && '👻'}
                  {selected.genre === 'scifi' && '🚀'}
                </span>
              </div>

              <p className="text-gray-600 text-sm dark:text-gray-400">{selected.description}</p>

              {/* Tags */}
              <div className="flex flex-wrap gap-1.5">
                {selected.tags.map((tag) => (
                  <span
                    key={tag}
                    className={`rounded-full px-2 py-0.5 font-medium text-xs ${GENRE_COLORS[selected.genre] ?? 'bg-gray-100 text-gray-600'}`}>
                    {tag}
                  </span>
                ))}
              </div>

              {/* Stats */}
              <div className="flex gap-6 text-sm">
                <div>
                  <span className="text-gray-500">{t('comicDrama.templateGenre')}:</span>{' '}
                  <span className="font-medium">{selected.genre}</span>
                </div>
                <div>
                  <span className="text-gray-500">{t('comicDrama.templateGallery.frames')}:</span>{' '}
                  <span className="font-medium">{selected.panelCount}</span>
                </div>
              </div>

              {/* Prompt preview */}
              <div className="rounded-lg border bg-gray-50 p-3 dark:bg-gray-900">
                <p className="font-medium text-gray-500 text-xs">{t('comicDrama.templateGallery.promptPreview')}</p>
                <p className="mt-1 text-sm">{selected.promptHint}</p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              {t('comicDrama.templateGallery.cancel')}
            </Button>
            <Button
              variant="default"
              onClick={() => {
                if (selected) {
                  onUseTemplate?.(selected)
                  setSelected(null)
                }
              }}>
              {t('comicDrama.templateGallery.useTemplate')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default TemplateGallery
export type { StoryTemplate }
