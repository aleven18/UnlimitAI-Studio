import { useTranslation } from 'react-i18next'

export function SleepAnalysis() {
  const { t } = useTranslation()

  return (
    <div className="col-span-full rounded-xl border bg-background p-4 lg:col-span-2">
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        {t('health.sleep.title', { defaultValue: '睡眠分析' })}
      </h3>
      <div className="flex h-56 items-center justify-center rounded-lg bg-muted/30 text-sm text-muted-foreground">
        {t('health.sleep.placeholder', { defaultValue: '连接 Health API 后显示睡眠分析图' })}
      </div>
    </div>
  )
}
