import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/websearch')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/WebSearchSettings'))
})
