import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/mcp/servers')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/McpSettings/McpServersList'))
})
