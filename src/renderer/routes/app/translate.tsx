import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/translate')({
  component: lazyRouteComponent(() => import('@renderer/pages/translate/TranslatePage'))
})
