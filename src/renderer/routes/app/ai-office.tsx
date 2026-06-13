import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/ai-office')({
  component: lazyRouteComponent(() => import('@renderer/pages/ai-office/AIOfficePage'))
})
