import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/general')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/CommonSettings'))
})
