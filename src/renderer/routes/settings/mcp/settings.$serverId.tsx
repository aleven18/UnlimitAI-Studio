import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/mcp/settings/$serverId')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/McpSettings/McpSettings'))
})
