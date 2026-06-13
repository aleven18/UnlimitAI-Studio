import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/quick-assistant')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/QuickAssistantSettings'))
})
