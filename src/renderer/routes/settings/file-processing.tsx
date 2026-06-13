import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/file-processing')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/FileProcessingSettings'))
})
