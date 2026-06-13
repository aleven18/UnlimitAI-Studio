import type { FC, PropsWithChildren } from 'react'

/**
 * AntdProvider is now a no-op passthrough.
 * All antd components have been migrated to @cherrystudio/ui primitives.
 */
const AntdProvider: FC<PropsWithChildren> = ({ children }) => {
  return <>{children}</>
}

export default AntdProvider
