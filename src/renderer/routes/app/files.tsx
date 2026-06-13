import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/files')({
  component: lazyRouteComponent(() => import('@renderer/pages/files/FilesPage'))
})
