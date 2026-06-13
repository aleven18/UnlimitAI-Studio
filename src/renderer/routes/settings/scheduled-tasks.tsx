import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/scheduled-tasks')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/TasksSettings'))
})
