import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

// 布局路由：SettingsPage 作为布局组件，使用 Outlet 渲染子路由
export const Route = createFileRoute('/settings')({
  component: lazyRouteComponent(() => import('@renderer/pages/settings/SettingsPage'))
})
