import { SettingsContentColumn } from '@renderer/pages/settings'
import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

const EnvironmentDependencies = lazyRouteComponent(
  () => import('@renderer/pages/settings/McpSettings/EnvironmentDependencies')
)

const PluginsWrapper = () => (
  <SettingsContentColumn className="bg-transparent">
    <EnvironmentDependencies />
  </SettingsContentColumn>
)

export const Route = createFileRoute('/settings/plugins')({
  component: PluginsWrapper
})
