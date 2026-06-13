import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/comic-drama/')({
  component: lazyRouteComponent(() => import('@renderer/pages/comic-drama'))
})
