import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/mini-app/')({
  component: lazyRouteComponent(() => import('@renderer/pages/mini-apps/MiniAppsPage'))
})
