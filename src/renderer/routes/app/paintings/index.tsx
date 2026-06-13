import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/paintings/')({
  component: lazyRouteComponent(() => import('@renderer/pages/paintings'))
})
