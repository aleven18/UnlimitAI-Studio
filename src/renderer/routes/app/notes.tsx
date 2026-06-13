import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/app/notes')({
  component: lazyRouteComponent(() => import('@renderer/pages/notes/NotesPage'))
})
