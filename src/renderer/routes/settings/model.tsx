import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/model')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/ModelSettings/ModelSettings'))
})
