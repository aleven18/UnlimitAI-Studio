import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/api-server')({
  component: lazyRouteComponent(
    () => import('@renderer/pages/settings/ToolSettings/ApiServerSettings'),
    'ApiServerSettings'
  )
})
