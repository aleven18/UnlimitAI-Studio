import { useTranslation } from 'react-i18next'

export function HeartRateChart() {
  const { t } = useTranslation()

  return (
    <div className="col-span-full rounded-xl border bg-background p-4 lg:col-span-2">
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        {t('health.heart_rate.title', { defaultValue: '心率趋势' })}
      </h3>
      <div className="flex h-56 items-center justify-center rounded-lg bg-muted/30 text-sm text-muted-foreground">
        {t('health.heart_rate.placeholder', { defaultValue: '连接 Health API 后显示心率趋势图' })}
      </div>
    </div>
  )
}
