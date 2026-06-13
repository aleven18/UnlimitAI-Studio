import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'
import * as z from 'zod'

const providerSettingsSearchSchema = z.object({
  addProviderData: z.string().optional(),
  filter: z.string().optional(),
  id: z.string().optional()
})

export const Route = createFileRoute('/settings/provider')({
  validateSearch: (search) => providerSettingsSearchSchema.parse(search),
  component: lazyRouteComponent(() => import('@renderer/pages/settings/ProviderSettings'), 'ProviderSettingsPage')
})
