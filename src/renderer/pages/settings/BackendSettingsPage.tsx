import { BackendStatusPanel } from './BackendStatusPanel'

export default function BackendSettingsPage() {
  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-6">
      <BackendStatusPanel />
    </div>
  )
}
