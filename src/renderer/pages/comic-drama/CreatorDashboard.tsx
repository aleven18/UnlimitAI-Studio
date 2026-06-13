import type { FC } from 'react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TrendingUp, TrendingDown, Image, Clock, Target, Minus } from 'lucide-react'
import { useComicProjects } from './hooks/useComicDramaData'
import ColorPalette from './components/ColorPalette'

// --- Types ---

interface KpiData {
  pagesThisWeek: number
  pagesLastWeek: number
  avgConsistency: number // 0-100
  totalImages: number
  mostActiveHour: number // 0-23
}

interface TrendPoint {
  day: string
  pages: number
  quality: number // 0-100
}

interface FeatureUsage {
  quickGenerate: number
  manualEdit: number
  template: number
}

interface StyleUsage {
  name: string
  count: number
}

interface CalendarDay {
  day: string
  value: number // 0-5 intensity
}

// --- Mock Data (kept for trend chart — no history backend yet) ---

/** Trend data is still mock because there is no historical stats backend. */
const MOCK_TREND: TrendPoint[] = [
  { day: '周一', pages: 5, quality: 78 },
  { day: '周二', pages: 8, quality: 80 },
  { day: '周三', pages: 6, quality: 82 },
  { day: '周四', pages: 12, quality: 79 },
  { day: '周五', pages: 7, quality: 85 },
  { day: '周六', pages: 4, quality: 81 },
  { day: '周日', pages: 5, quality: 83 }
]

const MOCK_FEATURES: FeatureUsage = {
  quickGenerate: 55,
  manualEdit: 30,
  template: 15
}

const MOCK_TOP_STYLES: StyleUsage[] = [
  { name: '漫画', count: 28 },
  { name: '动漫', count: 19 },
  { name: '水彩', count: 8 }
]

const MOCK_TOP_TEMPLATES: StyleUsage[] = [
  { name: '校园日常', count: 12 },
  { name: '热血冒险', count: 9 },
  { name: '悬疑推理', count: 6 }
]

const MOCK_CONSISTENCY_DIST = [
  { range: '0-20', count: 2 },
  { range: '20-40', count: 5 },
  { range: '40-60', count: 12 },
  { range: '60-80', count: 35 },
  { range: '80-100', count: 48 }
]

const MOCK_CALENDAR: CalendarDay[] = [
  { day: '一', value: 3 },
  { day: '二', value: 5 },
  { day: '三', value: 2 },
  { day: '四', value: 5 },
  { day: '五', value: 4 },
  { day: '六', value: 1 },
  { day: '日', value: 3 }
]

const MOCK_REGEN_RATE = 12 // percent
const MOCK_ADOPTION_RATE = 68 // percent

// --- Sub-components ---

/** Mini sparkline-style SVG line chart */
const TrendChart: FC<{ data: TrendPoint[]; isDark: boolean }> = ({ data, isDark }) => {
  const maxPages = Math.max(...data.map((d) => d.pages), 1)
  const maxQuality = 100
  const w = 700
  const h = 200
  const padX = 40
  const padY = 20
  const innerW = w - padX * 2
  const innerH = h - padY * 2

  const points = data.map((d, i) => ({
    x: padX + (i / Math.max(data.length - 1, 1)) * innerW,
    yPages: padY + innerH - (d.pages / maxPages) * innerH,
    yQuality: padY + innerH - (d.quality / maxQuality) * innerH,
    label: d.day
  }))

  const toPath = (ys: { x: number; y: number }[]) => ys.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ maxHeight: 220 }}>
      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
        <line
          key={ratio}
          x1={padX}
          y1={padY + innerH * ratio}
          x2={w - padX}
          y2={padY + innerH * ratio}
          stroke={isDark ? '#374151' : '#e5e7eb'}
          strokeWidth={1}
        />
      ))}
      {/* Page count line */}
      <path
        d={toPath(points.map((p) => ({ x: p.x, y: p.yPages })))}
        fill="none"
        stroke="#3b82f6"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Quality line */}
      <path
        d={toPath(points.map((p) => ({ x: p.x, y: p.yQuality })))}
        fill="none"
        stroke="#10b981"
        strokeWidth={2}
        strokeDasharray="6 3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Labels */}
      {points.map((p) => (
        <text key={p.label} x={p.x} y={h - 4} textAnchor="middle" className="fill-gray-400" fontSize={11}>
          {p.label}
        </text>
      ))}
      {/* Dots */}
      {points.map((p, i) => (
        <g key={`dot-${i}`}>
          <circle cx={p.x} cy={p.yPages} r={4} fill="#3b82f6" />
          <circle cx={p.x} cy={p.yQuality} r={3} fill="#10b981" />
        </g>
      ))}
      {/* Legend */}
      <circle cx={padX} cy={h - 4} r={4} fill="#3b82f6" />
      <text x={padX + 8} y={h - 1} fontSize={10} className="fill-gray-500">
        创作页数
      </text>
      <circle cx={padX + 80} cy={h - 4} r={4} fill="#10b981" />
      <text x={padX + 88} y={h - 1} fontSize={10} className="fill-gray-500">
        质量评分
      </text>
    </svg>
  )
}

/** Donut chart for feature usage */
const DonutChart: FC<{ data: FeatureUsage; isDark: boolean }> = ({ data, isDark }) => {
  const total = data.quickGenerate + data.manualEdit + data.template
  const segments = [
    { value: data.quickGenerate, color: '#3b82f6', label: '一键生成' },
    { value: data.manualEdit, color: '#f59e0b', label: '手动编辑' },
    { value: data.template, color: '#8b5cf6', label: '模板' }
  ]

  let cumulative = 0
  const arcs = segments.map((seg) => {
    const startAngle = (cumulative / total) * 360
    cumulative += seg.value
    const endAngle = (cumulative / total) * 360
    return { ...seg, startAngle, endAngle }
  })

  const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
  }

  const describeArc = (cx: number, cy: number, r: number, start: number, end: number) => {
    const s = polarToCartesian(cx, cy, r, end)
    const e = polarToCartesian(cx, cy, r, start)
    const large = end - start > 180 ? 1 : 0
    return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 0 ${e.x} ${e.y}`
  }

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0">
        {arcs.map((arc) => (
          <path
            key={arc.label}
            d={describeArc(60, 60, 48, arc.startAngle, arc.endAngle)}
            fill="none"
            stroke={arc.color}
            strokeWidth={14}
            strokeLinecap="round"
          />
        ))}
        <text
          x={60}
          y={56}
          textAnchor="middle"
          fontSize={16}
          fontWeight="bold"
          className={isDark ? 'fill-gray-200' : 'fill-gray-800'}>
          {total}
        </text>
        <text x={60} y={72} textAnchor="middle" fontSize={9} className="fill-gray-400">
          总使用
        </text>
      </svg>
      <div className="flex flex-col gap-2 text-xs">
        {arcs.map((arc) => (
          <div key={arc.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: arc.color }} />
            <span className={isDark ? 'text-gray-300' : 'text-gray-600'}>{arc.label}</span>
            <span className="ml-auto font-medium">{arc.value}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Histogram for consistency distribution */
const Histogram: FC<{ data: { range: string; count: number }[]; isDark: boolean }> = ({ data, isDark }) => {
  const maxCount = Math.max(...data.map((d) => d.count), 1)

  return (
    <div className="flex items-end gap-2" style={{ height: 100 }}>
      {data.map((d) => {
        const h = (d.count / maxCount) * 100
        return (
          <div key={d.range} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-gray-500 text-xs tabular-nums">{d.count}</span>
            <div className="w-full rounded-t bg-blue-500/80 transition-all" style={{ height: `${h}%`, minHeight: 4 }} />
            <span className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{d.range}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Mini ring gauge */
const RingGauge: FC<{ value: number; isDark: boolean }> = ({ value, isDark }) => {
  const r = 22
  const c = 2 * Math.PI * r
  const offset = c - (value / 100) * c
  const color = value >= 80 ? '#10b981' : value >= 60 ? '#f59e0b' : '#ef4444'

  return (
    <div className="relative h-14 w-14">
      <svg viewBox="0 0 56 56" className="-rotate-90 h-14 w-14">
        <circle cx={28} cy={28} r={r} fill="none" stroke={isDark ? '#374151' : '#e5e7eb'} strokeWidth={5} />
        <circle
          cx={28}
          cy={28}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center font-bold text-xs ${
          isDark ? 'text-gray-200' : 'text-gray-800'
        }`}>
        {value}
      </span>
    </div>
  )
}

// --- Main Component ---

const CreatorDashboard: FC = () => {
  const { t } = useTranslation()
  const [isDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const [trendRange, setTrendRange] = useState<'7d' | '30d'>('7d')
  const [showColorPalette, setShowColorPalette] = useState(false)

  // --- Real project data ---
  const { projects, isLoading } = useComicProjects()

  const kpi = useMemo<KpiData>(() => {
    const now = new Date()
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)

    const projectsThisWeek = projects.filter((p) => new Date(p.createdAt) >= oneWeekAgo)
    const projectsLastWeek = projects.filter(
      (p) => new Date(p.createdAt) >= twoWeeksAgo && new Date(p.createdAt) < oneWeekAgo
    )

    // Rough heuristic: estimate pages from project count (each project ~ several pages)
    const pagesThisWeek = projectsThisWeek.length * 8
    const pagesLastWeek = projectsLastWeek.length * 8

    return {
      pagesThisWeek,
      pagesLastWeek,
      avgConsistency: 82, // kept as default — no backend field yet
      totalImages: projects.length * 12, // rough estimate
      mostActiveHour: 14 // kept as default — no usage analytics yet
    }
  }, [projects])

  const pagesDiff = kpi.pagesThisWeek - kpi.pagesLastWeek
  const pagesUp = pagesDiff >= 0

  // Calendar heat colors
  const heatColor = (v: number) => {
    const colors = isDark
      ? ['bg-gray-800', 'bg-green-900/60', 'bg-green-700/60', 'bg-green-500/60', 'bg-green-400/60', 'bg-green-300/70']
      : ['bg-gray-100', 'bg-green-100', 'bg-green-200', 'bg-green-300', 'bg-green-400', 'bg-green-500']
    return colors[Math.min(v, 5)]
  }

  const cardClass = `rounded-xl border p-4 ${isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-200 bg-white'}`

  return (
    <div className={`h-full overflow-auto ${isDark ? 'bg-gray-950 text-gray-100' : 'bg-gray-50 text-gray-900'}`}>
      <div className="mx-auto max-w-6xl p-6">
        {/* ===== Header ===== */}
        <div className="mb-6">
          <h2 className="font-bold text-xl">{t('comicDrama.dashboard.title')}</h2>
          <p className="mt-1 text-gray-500 text-sm">{t('comicDrama.dashboard.subtitle')}</p>
        </div>

        {/* ===== KPI Cards ===== */}
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {/* Pages this week */}
          <div className={cardClass}>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 text-xs">{t('comicDrama.dashboard.kpi.pagesThisWeek')}</span>
              {pagesUp ? (
                <TrendingUp size={14} className="text-green-500" />
              ) : (
                <TrendingDown size={14} className="text-red-500" />
              )}
            </div>
            <div className="mt-2 font-bold text-2xl">{kpi.pagesThisWeek}</div>
            <div className={`mt-1 flex items-center gap-1 text-xs ${pagesUp ? 'text-green-500' : 'text-red-500'}`}>
              {pagesUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              <span>
                {pagesUp ? '↑' : '↓'} {Math.abs(pagesDiff)} vs {t('comicDrama.dashboard.lastWeek')}
              </span>
            </div>
          </div>

          {/* Avg consistency */}
          <div className={cardClass}>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 text-xs">{t('comicDrama.dashboard.kpi.avgConsistency')}</span>
              <Target size={14} className="text-blue-400" />
            </div>
            <div className="mt-2 flex items-center gap-3">
              <RingGauge value={kpi.avgConsistency} isDark={isDark} />
              <div className="font-bold text-2xl">{kpi.avgConsistency}%</div>
            </div>
          </div>

          {/* Total images */}
          <div className={cardClass}>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 text-xs">{t('comicDrama.dashboard.kpi.totalImages')}</span>
              <Image size={14} className="text-purple-400" />
            </div>
            <div className="mt-2 font-bold text-2xl">{kpi.totalImages.toLocaleString()}</div>
            <div className="mt-1 text-gray-400 text-xs">{t('comicDrama.dashboard.cumulative')}</div>
          </div>

          {/* Most active hour */}
          <div className={cardClass}>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 text-xs">{t('comicDrama.dashboard.kpi.mostActive')}</span>
              <Clock size={14} className="text-amber-400" />
            </div>
            <div className="mt-2 font-bold text-2xl">{kpi.mostActiveHour}:00</div>
            <div className="mt-1 text-gray-400 text-xs">{t('comicDrama.dashboard.kpi.peakHour')}</div>
          </div>
        </div>

        {/* ===== Trend Chart ===== */}
        <div
          className={`mb-6 rounded-xl border p-4 ${isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-200 bg-white'}`}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-sm">{t('comicDrama.dashboard.trend.title')}</h3>
            <div className="flex gap-1">
              {(['7d', '30d'] as const).map((range) => (
                <button
                  key={range}
                  className={`rounded px-2 py-0.5 text-xs ${
                    trendRange === range
                      ? 'bg-blue-600 text-white'
                      : isDark
                        ? 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                        : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                  }`}
                  onClick={() => setTrendRange(range)}>
                  {range === '7d' ? '7 天' : '30 天'}
                </button>
              ))}
            </div>
          </div>
          <TrendChart data={MOCK_TREND} isDark={isDark} />
        </div>

        {/* ===== Analysis Section (2 columns) ===== */}
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Feature Distribution */}
          <div className={cardClass}>
            <h3 className="mb-3 font-semibold text-sm">{t('comicDrama.dashboard.featureDistribution')}</h3>
            <DonutChart data={MOCK_FEATURES} isDark={isDark} />

            {/* Top styles */}
            <div className="mt-4">
              <p className="mb-2 font-medium text-gray-500 text-xs">{t('comicDrama.dashboard.topStyles')}</p>
              {MOCK_TOP_STYLES.map((s, i) => (
                <div key={i} className="mb-1.5 flex items-center gap-2 text-xs">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-blue-100 font-bold text-[10px] text-blue-600">
                    {i + 1}
                  </span>
                  <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{s.name}</span>
                  <span className="ml-auto text-gray-400">{s.count}</span>
                </div>
              ))}
            </div>

            {/* Top templates */}
            <div className="mt-4">
              <p className="mb-2 font-medium text-gray-500 text-xs">{t('comicDrama.dashboard.topTemplates')}</p>
              {MOCK_TOP_TEMPLATES.map((s, i) => (
                <div key={i} className="mb-1.5 flex items-center gap-2 text-xs">
                  <span className="flex h-4 w-4 items-center justify-center rounded bg-purple-100 font-bold text-[10px] text-purple-600">
                    {i + 1}
                  </span>
                  <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{s.name}</span>
                  <span className="ml-auto text-gray-400">{s.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Quality Report */}
          <div className={cardClass}>
            <h3 className="mb-3 font-semibold text-sm">{t('comicDrama.dashboard.qualityReport')}</h3>

            {/* Consistency histogram */}
            <p className="mb-1 text-gray-500 text-xs">{t('comicDrama.dashboard.consistencyDistribution')}</p>
            <Histogram data={MOCK_CONSISTENCY_DIST} isDark={isDark} />

            {/* Regen rate */}
            <div className="mt-4 flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700">
              <div>
                <p className="text-gray-500 text-xs">{t('comicDrama.dashboard.regenRate')}</p>
                <p className="font-bold text-lg">{MOCK_REGEN_RATE}%</p>
              </div>
              <div
                className={`rounded-full px-2 py-0.5 text-xs ${
                  MOCK_REGEN_RATE < 15 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                }`}>
                {MOCK_REGEN_RATE < 15 ? '优秀' : '一般'}
              </div>
            </div>

            {/* Adoption rate */}
            <div className="mt-3 flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700">
              <div>
                <p className="text-gray-500 text-xs">{t('comicDrama.dashboard.adoptionRate')}</p>
                <p className="font-bold text-lg">{MOCK_ADOPTION_RATE}%</p>
              </div>
              <div className="h-2 w-24 rounded-full bg-gray-200">
                <div className="h-2 rounded-full bg-blue-500" style={{ width: `${MOCK_ADOPTION_RATE}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* ===== Activity Calendar ===== */}
        <div className={cardClass}>
          <h3 className="mb-3 font-semibold text-sm">{t('comicDrama.dashboard.activityCalendar')}</h3>
          <div className="flex gap-3">
            {MOCK_CALENDAR.map((day) => (
              <div key={day.day} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-gray-500 text-xs">{day.day}</span>
                <div className={`h-10 w-full rounded ${heatColor(day.value)}`} title={`${day.value} 次创作`} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[10px] text-gray-400">
            <span>{t('comicDrama.dashboard.less')}</span>
            {[0, 1, 2, 3, 4, 5].map((v) => (
              <div key={v} className={`h-3 w-3 rounded ${heatColor(v)}`} />
            ))}
            <span>{t('comicDrama.dashboard.more')}</span>
          </div>
        </div>

        {/* ===== Color Consistency ===== */}
        <div className={cardClass}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-sm">{t('comicDrama.dashboard.colorConsistency', '色彩一致性')}</h3>
            <button
              className={`rounded px-2 py-0.5 text-xs ${showColorPalette ? 'bg-blue-600 text-white' : isDark ? 'bg-gray-800 text-gray-400' : 'bg-gray-200 text-gray-600'}`}
              onClick={() => setShowColorPalette((v) => !v)}>
              {showColorPalette ? t('comicDrama.dashboard.collapse', '收起') : t('comicDrama.dashboard.expand', '展开')}
            </button>
          </div>
          {showColorPalette && <ColorPalette consistencyScore={kpi.avgConsistency} />}
        </div>
      </div>
    </div>
  )
}

export default CreatorDashboard
