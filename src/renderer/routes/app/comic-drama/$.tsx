import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

// Catch-all splat route: any path under /app/comic-drama/* renders the same
// ComicDramaPage as the index route.
export const Route = createFileRoute('/app/comic-drama/$')({
  component: lazyRouteComponent(() => import('@renderer/pages/comic-drama'))
})
