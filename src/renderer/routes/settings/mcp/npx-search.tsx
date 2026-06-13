import { useTheme } from '@renderer/context/ThemeProvider'
import { SettingsContentColumn } from '@renderer/pages/settings'
import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

const NpxSearch = lazyRouteComponent(() => import('@renderer/pages/settings/McpSettings/NpxSearch'))

const NpxSearchWrapper = () => {
  const { theme } = useTheme()
  return (
    <SettingsContentColumn theme={theme} innerClassName="max-w-[1200px]">
      <NpxSearch />
    </SettingsContentColumn>
  )
}

export const Route = createFileRoute('/settings/mcp/npx-search')({
  component: NpxSearchWrapper
})
