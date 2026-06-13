import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/chat')({
  component: lazyRouteComponent(() => import('@renderer/pages/home/HomePage'))
})
