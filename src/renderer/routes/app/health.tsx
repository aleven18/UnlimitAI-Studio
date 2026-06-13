import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/health')({
  component: lazyRouteComponent(() => import('@renderer/pages/health/HealthPage'))
})
