import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/prompts')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/PromptSettings'))
})
