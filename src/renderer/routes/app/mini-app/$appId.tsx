import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/mini-app/$appId')({
  component: lazyRouteComponent(() => import('@renderer/pages/mini-apps/MiniAppPage'))
})
