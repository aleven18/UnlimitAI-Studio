import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/library')({
  component: lazyRouteComponent(() => import('@renderer/pages/library/LibraryPage'))
})
