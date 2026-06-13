import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/knowledge')({
  component: lazyRouteComponent(() => import('@renderer/pages/knowledge/KnowledgePage'))
})
