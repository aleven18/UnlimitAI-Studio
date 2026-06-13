import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/settings/backend')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/BackendSettingsPage'))
})
