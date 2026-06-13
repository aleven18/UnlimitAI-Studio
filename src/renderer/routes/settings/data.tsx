import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/data')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/DataSettings/DataSettings'))
})
