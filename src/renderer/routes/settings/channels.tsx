import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/channels')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/ChannelsSettings'))
})
