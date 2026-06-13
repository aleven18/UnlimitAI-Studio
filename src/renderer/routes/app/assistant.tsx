import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/assistant')({
  component: lazyRouteComponent(() => import('@renderer/pages/store/assistants/presets/AssistantPresetsPage'))
})
