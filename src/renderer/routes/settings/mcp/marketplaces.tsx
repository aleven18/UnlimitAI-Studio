import { SettingsContentColumn } from '@renderer/pages/settings'
import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

const McpMarketList = lazyRouteComponent(() => import('@renderer/pages/settings/McpSettings/McpMarketList'))

const MarketplacesWrapper = () => (
  <SettingsContentColumn>
    <McpMarketList />
  </SettingsContentColumn>
)

export const Route = createFileRoute('/settings/mcp/marketplaces')({
  component: MarketplacesWrapper
})
