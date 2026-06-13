import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/agents')({
  component: lazyRouteComponent(() => import('@renderer/pages/agents/AgentPage'))
})
