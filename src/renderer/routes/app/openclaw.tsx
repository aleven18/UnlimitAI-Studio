import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/openclaw')({
  component: lazyRouteComponent(() => import('@renderer/pages/openclaw/OpenClawPage'))
})
