import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/smart-home')({
  component: lazyRouteComponent(() => import('@renderer/pages/smart-home/SmartHomePage'))
})
