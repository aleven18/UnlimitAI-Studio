import { SettingsContentColumn } from '@renderer/pages/settings'
import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

const EnvironmentDependencies = lazyRouteComponent(
  () => import('@renderer/pages/settings/McpSettings/EnvironmentDependencies')
)

const McpInstallWrapper = () => (
  <SettingsContentColumn className="bg-inherit">
    <EnvironmentDependencies />
  </SettingsContentColumn>
)

export const Route = createFileRoute('/settings/mcp/mcp-install')({
  component: McpInstallWrapper
})
