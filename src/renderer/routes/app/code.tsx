import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/code')({
  component: lazyRouteComponent(() => import('@renderer/pages/code/CodeCliPage'))
})
