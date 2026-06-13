import { useTranslation } from 'react-i18next'

export function ActivityTracker() {
  const { t } = useTranslation()

  return (
    <div className="col-span-full rounded-xl border bg-background p-4">
      <h3 className="mb-3 text-sm font-semibold text-foreground">
        {t('health.activity.title', { defaultValue: '运动记录' })}
      </h3>
      <div className="flex h-40 items-center justify-center rounded-lg bg-muted/30 text-sm text-muted-foreground">
        {t('health.activity.placeholder', { defaultValue: '连接 Health API 后显示运动记录' })}
      </div>
    </div>
  )
}
