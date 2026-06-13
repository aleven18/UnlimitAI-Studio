import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/settings/selection-assistant')({
  component: lazyRouteComponent(
    () => import('@renderer/pages/settings/SelectionAssistantSettings/SelectionAssistantSettings')
  )
})
