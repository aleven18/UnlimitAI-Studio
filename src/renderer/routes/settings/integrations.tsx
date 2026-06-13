import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/integrations')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/IntegrationSettings'))
})
