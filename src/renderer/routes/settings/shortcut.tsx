import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/shortcut')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/ShortcutSettings'))
})
