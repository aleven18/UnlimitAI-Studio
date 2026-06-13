import { SettingsContentColumn } from '@renderer/pages/settings'
import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

const BuiltinMcpServerList = lazyRouteComponent(
  () => import('@renderer/pages/settings/McpSettings/BuiltinMcpServerList')
)

const BuiltinWrapper = () => (
  <SettingsContentColumn>
    <BuiltinMcpServerList />
  </SettingsContentColumn>
)

export const Route = createFileRoute('/settings/mcp/builtin')({
  component: BuiltinWrapper
})
