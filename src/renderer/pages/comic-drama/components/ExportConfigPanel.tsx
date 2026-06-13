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
import { FolderOpen } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Format constants
const IMAGE_FORMATS = ['png', 'jpeg', 'webp'] as const
const COLOR_SPACES = ['sRGB', 'AdobeRGB', 'DisplayP3'] as const
const PDF_SIZES = ['a4', 'b5', 'letter', 'custom'] as const
const VIDEO_RESOLUTIONS = ['480p', '720p', '1080p', '2k', '4k'] as const
const VIDEO_FPS = [24, 25, 30, 60] as const
const VIDEO_CODECS = ['h264', 'h265', 'vp9', 'av1'] as const
const AUDIO_CODECS = ['aac', 'mp3', 'opus', 'flac'] as const
const OVERWRITE_POLICIES = ['skip', 'overwrite', 'rename'] as const

// Export presets
const EXPORT_PRESETS = [
  { id: 'web', label: 'Web 发布', format: 'image' },
  { id: 'print', label: '印刷', format: 'pdf' },
  { id: 'social', label: '社交平台', format: 'image' },
  { id: 'ebook', label: '电子书', format: 'epub' },
  { id: '4k-video', label: '4K 视频', format: 'video' }
] as const

interface ImageConfig {
  format: string
  quality: number
  dpi: number
  colorSpace: string
  embedMetadata: boolean
}

interface PdfConfig {
  pageSize: string
  pageWidth: number
  pageHeight: number
  orientation: 'portrait' | 'landscape'
  marginTop: number
  marginRight: number
  marginBottom: number
  marginLeft: number
  bleedEnabled: boolean
  bleedWidth: number
  pageNumbers: boolean
  pageNumberPosition: string
  pageNumberFont: string
}

interface EpubConfig {
  title: string
  author: string
  language: string
  publisher: string
  coverImage: string
  generateToc: boolean
}

interface VideoConfig {
  resolution: string
  fps: number
  codec: string
  bitrate: number
  audioCodec: string
  audioBitrate: number
}

interface ExportConfigState {
  activeTab: string
  image: ImageConfig
  pdf: PdfConfig
  epub: EpubConfig
  video: VideoConfig
  namingTemplate: string
  outputDir: string
  overwritePolicy: string
}

const DEFAULT_STATE: ExportConfigState = {
  activeTab: 'image',
  image: {
    format: 'png',
    quality: 95,
    dpi: 300,
    colorSpace: 'sRGB',
    embedMetadata: false
  },
  pdf: {
    pageSize: 'a4',
    pageWidth: 210,
    pageHeight: 297,
    orientation: 'portrait',
    marginTop: 10,
    marginRight: 10,
    marginBottom: 10,
    marginLeft: 10,
    bleedEnabled: false,
    bleedWidth: 3,
    pageNumbers: true,
    pageNumberPosition: 'bottom-center',
    pageNumberFont: 'sans-serif'
  },
  epub: {
    title: '',
    author: '',
    language: 'zh',
    publisher: '',
    coverImage: '',
    generateToc: true
  },
  video: {
    resolution: '1080p',
    fps: 30,
    codec: 'h264',
    bitrate: 8,
    audioCodec: 'aac',
    audioBitrate: 128
  },
  namingTemplate: '{{project}}_{{page}}_{{timestamp}}',
  outputDir: '',
  overwritePolicy: 'skip'
}

interface ExportConfigPanelProps {
  value?: Partial<ExportConfigState>
  onChange?: (state: ExportConfigState) => void
  onExport?: (state: ExportConfigState) => void
}

const ExportConfigPanel: FC<ExportConfigPanelProps> = ({ value, onChange, onExport }) => {
  const { t } = useTranslation()
  const [state, setState] = useState<ExportConfigState>({ ...DEFAULT_STATE, ...value })

  const update = useCallback(
    (patch: Partial<ExportConfigState>) => {
      const next = { ...state, ...patch }
      setState(next)
      onChange?.(next)
    },
    [state, onChange]
  )

  const updateImage = (patch: Partial<ImageConfig>) => update({ image: { ...state.image, ...patch } })
  const updatePdf = (patch: Partial<PdfConfig>) => update({ pdf: { ...state.pdf, ...patch } })
  const updateEpub = (patch: Partial<EpubConfig>) => update({ epub: { ...state.epub, ...patch } })
  const updateVideo = (patch: Partial<VideoConfig>) => update({ video: { ...state.video, ...patch } })

  const applyPreset = (presetId: string) => {
    switch (presetId) {
      case 'web':
        updateImage({ format: 'webp', quality: 85, dpi: 150, colorSpace: 'sRGB', embedMetadata: false })
        update({ activeTab: 'image' })
        break
      case 'print':
        updatePdf({ pageSize: 'a4', orientation: 'portrait', marginTop: 15, bleedEnabled: true, bleedWidth: 3 })
        update({ activeTab: 'pdf' })
        break
      case 'social':
        updateImage({ format: 'jpeg', quality: 90, dpi: 150, colorSpace: 'sRGB', embedMetadata: false })
        update({ activeTab: 'image' })
        break
      case 'ebook':
        update({ activeTab: 'epub' })
        break
      case '4k-video':
        updateVideo({ resolution: '4k', fps: 30, codec: 'h265', bitrate: 25 })
        update({ activeTab: 'video' })
        break
    }
  }

  // Naming template preview
  const previewName = state.namingTemplate
    .replace('{{project}}', 'MyProject')
    .replace('{{page}}', '001')
    .replace('{{timestamp}}', '20260608')
    .replace('{{sequence}}', '01')

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Format tabs */}
      <Tabs value={state.activeTab} onValueChange={(v) => update({ activeTab: v })}>
        <TabsList className="mx-4 mt-3 w-auto">
          <TabsTrigger value="image">{t('comicDrama.exportConfig.image', '图片')}</TabsTrigger>
          <TabsTrigger value="pdf">PDF</TabsTrigger>
          <TabsTrigger value="epub">EPUB</TabsTrigger>
          <TabsTrigger value="video">{t('comicDrama.exportConfig.video', '视频')}</TabsTrigger>
        </TabsList>

        {/* Image config */}
        <TabsContent value="image" className="space-y-3 px-4">
          <div className="space-y-1">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.format', '格式')}</label>
            <Select value={state.image.format} onValueChange={(v) => updateImage({ format: v })}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {IMAGE_FORMATS.map((f) => (
                  <SelectItem key={f} value={f}>
                    {f.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {(state.image.format === 'jpeg' || state.image.format === 'webp') && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.quality', '质量')}</label>
                <Input
                  type="number"
                  className="h-6 w-14 text-xs"
                  value={state.image.quality}
                  min={1}
                  max={100}
                  onChange={(e) => updateImage({ quality: Number(e.target.value) })}
                />
              </div>
              <Slider
                value={[state.image.quality]}
                onValueChange={([v]) => updateImage({ quality: v })}
                min={1}
                max={100}
                step={1}
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-gray-600 text-xs">DPI</label>
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.image.dpi}
              min={72}
              max={600}
              onChange={(e) => updateImage({ dpi: Number(e.target.value) })}
            />
          </div>

          <div className="space-y-1">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.colorSpace', '色彩空间')}</label>
            <Select value={state.image.colorSpace} onValueChange={(v) => updateImage({ colorSpace: v })}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COLOR_SPACES.map((cs) => (
                  <SelectItem key={cs} value={cs}>
                    {cs}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.embedMetadata', '嵌入元数据')}</label>
            <Switch checked={state.image.embedMetadata} onCheckedChange={(v) => updateImage({ embedMetadata: v })} />
          </div>
        </TabsContent>

        {/* PDF config */}
        <TabsContent value="pdf" className="space-y-3 px-4">
          <div className="space-y-1">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.pageSize', '页面尺寸')}</label>
            <Select value={state.pdf.pageSize} onValueChange={(v) => updatePdf({ pageSize: v })}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PDF_SIZES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s === 'custom' ? t('comicDrama.exportConfig.custom', '自定义') : s.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {state.pdf.pageSize === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-0.5">
                <label className="text-gray-500 text-xs">W (mm)</label>
                <Input
                  type="number"
                  className="h-7 text-xs"
                  value={state.pdf.pageWidth}
                  onChange={(e) => updatePdf({ pageWidth: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-gray-500 text-xs">H (mm)</label>
                <Input
                  type="number"
                  className="h-7 text-xs"
                  value={state.pdf.pageHeight}
                  onChange={(e) => updatePdf({ pageHeight: Number(e.target.value) })}
                />
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              variant={state.pdf.orientation === 'portrait' ? 'default' : 'outline'}
              size="sm"
              className="h-7 flex-1 text-xs"
              onClick={() => updatePdf({ orientation: 'portrait' })}>
              {t('comicDrama.exportConfig.portrait', '竖版')}
            </Button>
            <Button
              variant={state.pdf.orientation === 'landscape' ? 'default' : 'outline'}
              size="sm"
              className="h-7 flex-1 text-xs"
              onClick={() => updatePdf({ orientation: 'landscape' })}>
              {t('comicDrama.exportConfig.landscape', '横版')}
            </Button>
          </div>

          {/* Margins */}
          <div className="space-y-2">
            <span className="font-medium text-gray-600 text-xs">
              {t('comicDrama.exportConfig.margins', '边距 (mm)')}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const).map((key) => (
                <div key={key} className="space-y-0.5">
                  <label className="text-gray-400 text-xs">
                    {t(`comicDrama.exportConfig.${key}`, key.replace('margin', ''))}
                  </label>
                  <Input
                    type="number"
                    className="h-7 text-xs"
                    value={state.pdf[key]}
                    onChange={(e) => updatePdf({ [key]: Number(e.target.value) })}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Bleed */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.bleed', '出血线')}</label>
              <Switch checked={state.pdf.bleedEnabled} onCheckedChange={(v) => updatePdf({ bleedEnabled: v })} />
            </div>
            {state.pdf.bleedEnabled && (
              <Input
                type="number"
                className="h-7 text-xs"
                value={state.pdf.bleedWidth}
                min={0}
                max={5}
                step={0.5}
                onChange={(e) => updatePdf({ bleedWidth: Number(e.target.value) })}
              />
            )}
          </div>

          {/* Page numbers */}
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.pageNumbers', '页码')}</label>
            <Switch checked={state.pdf.pageNumbers} onCheckedChange={(v) => updatePdf({ pageNumbers: v })} />
          </div>
        </TabsContent>

        {/* EPUB config */}
        <TabsContent value="epub" className="space-y-3 px-4">
          {(
            [
              { key: 'title', label: t('comicDrama.exportConfig.epubTitle', '标题'), placeholder: '书名' },
              { key: 'author', label: t('comicDrama.exportConfig.epubAuthor', '作者'), placeholder: '作者' },
              { key: 'language', label: t('comicDrama.exportConfig.epubLanguage', '语言'), placeholder: 'zh' },
              {
                key: 'publisher',
                label: t('comicDrama.exportConfig.epubPublisher', '出版社'),
                placeholder: '出版社名称'
              }
            ] as const
          ).map((field) => (
            <div key={field.key} className="space-y-1">
              <label className="text-gray-600 text-xs">{field.label}</label>
              <Input
                className="h-7 text-xs"
                value={state.epub[field.key as keyof EpubConfig]}
                placeholder={field.placeholder}
                onChange={(e) => updateEpub({ [field.key]: e.target.value })}
              />
            </div>
          ))}

          <div className="space-y-1">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.coverImage', '封面图')}</label>
            <div className="flex gap-2">
              <Input
                className="h-7 flex-1 text-xs"
                value={state.epub.coverImage}
                placeholder={t('comicDrama.exportConfig.selectImage', '选择图片...')}
                readOnly
              />
              <Button variant="outline" size="sm" className="h-7 text-xs">
                {t('comicDrama.exportConfig.browse', '浏览')}
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.generateToc', '生成目录')}</label>
            <Switch checked={state.epub.generateToc} onCheckedChange={(v) => updateEpub({ generateToc: v })} />
          </div>
        </TabsContent>

        {/* Video config */}
        <TabsContent value="video" className="space-y-3 px-4">
          <div className="space-y-1">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.resolution', '分辨率')}</label>
            <Select value={state.video.resolution} onValueChange={(v) => updateVideo({ resolution: v })}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VIDEO_RESOLUTIONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.fps', '帧率')}</label>
            <Select value={String(state.video.fps)} onValueChange={(v) => updateVideo({ fps: Number(v) })}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VIDEO_FPS.map((f) => (
                  <SelectItem key={f} value={String(f)}>
                    {f} fps
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.codec', '编码器')}</label>
            <Select value={state.video.codec} onValueChange={(v) => updateVideo({ codec: v })}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VIDEO_CODECS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.bitrate', '码率')}</label>
              <div className="flex items-center gap-1">
                <Input
                  type="number"
                  className="h-6 w-14 text-xs"
                  value={state.video.bitrate}
                  min={1}
                  max={50}
                  onChange={(e) => updateVideo({ bitrate: Number(e.target.value) })}
                />
                <span className="text-gray-400 text-xs">Mbps</span>
              </div>
            </div>
            <Slider
              value={[state.video.bitrate]}
              onValueChange={([v]) => updateVideo({ bitrate: v })}
              min={1}
              max={50}
              step={1}
            />
          </div>

          <div className="space-y-1">
            <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.audioCodec', '音频编码')}</label>
            <Select value={state.video.audioCodec} onValueChange={(v) => updateVideo({ audioCodec: v })}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AUDIO_CODECS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.audioBitrate', '音频码率')}</label>
              <div className="flex items-center gap-1">
                <Input
                  type="number"
                  className="h-6 w-14 text-xs"
                  value={state.video.audioBitrate}
                  min={64}
                  max={320}
                  step={32}
                  onChange={(e) => updateVideo({ audioBitrate: Number(e.target.value) })}
                />
                <span className="text-gray-400 text-xs">kbps</span>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Common config */}
      <div className="space-y-3 border-t p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.exportConfig.general', '通用配置')}
        </h3>

        {/* Naming template */}
        <div className="space-y-1">
          <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.namingTemplate', '文件命名模板')}</label>
          <Input
            className="h-7 font-mono text-xs"
            value={state.namingTemplate}
            onChange={(e) => update({ namingTemplate: e.target.value })}
          />
          <span className="text-gray-400 text-xs">
            {t('comicDrama.exportConfig.preview', '预览')}: {previewName}
          </span>
        </div>

        {/* Output dir */}
        <div className="space-y-1">
          <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.outputDir', '输出目录')}</label>
          <div className="flex gap-2">
            <Input
              className="h-7 flex-1 text-xs"
              value={state.outputDir}
              onChange={(e) => update({ outputDir: e.target.value })}
              placeholder={t('comicDrama.exportConfig.selectDir', '选择输出目录...')}
            />
            <Button variant="outline" size="sm" className="h-7 text-xs">
              <FolderOpen className="mr-1 h-3 w-3" />
              {t('comicDrama.exportConfig.browse', '浏览')}
            </Button>
          </div>
        </div>

        {/* Overwrite policy */}
        <div className="space-y-1">
          <label className="text-gray-600 text-xs">{t('comicDrama.exportConfig.overwrite', '覆盖策略')}</label>
          <Select value={state.overwritePolicy} onValueChange={(v) => update({ overwritePolicy: v })}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OVERWRITE_POLICIES.map((p) => (
                <SelectItem key={p} value={p}>
                  {t(`comicDrama.exportConfig.overwrite_${p}`, p)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Preset bar */}
      <div className="border-t p-4">
        <h4 className="mb-2 font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.exportConfig.presets', '预设快选')}
        </h4>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {EXPORT_PRESETS.map((p) => (
            <button
              key={p.id}
              className="shrink-0 rounded-md border px-3 py-1.5 text-xs transition-colors hover:border-blue-300 hover:bg-blue-50"
              onClick={() => applyPreset(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <Button className="w-full" size="sm" onClick={() => onExport?.(state)}>
          {t('comicDrama.exportConfig.export', '导出')}
        </Button>
      </div>
    </div>
  )
}

export default ExportConfigPanel
export type { ExportConfigPanelProps, ExportConfigState, ImageConfig, PdfConfig, EpubConfig, VideoConfig }
