import type { HealthMonitoringResult } from '@renderer/components/AIOffice'
import { HealthPanel, NutritionPanel, SmartHomePanel } from '@renderer/components/AIOffice'

interface OfficeSidePanelProps {
  healthPanelVisible: boolean
  smartHomePanelVisible: boolean
  nutritionPanelVisible: boolean
  healthData: HealthMonitoringResult['healthData']
  onHealthClose: () => void
  onSmartHomeClose: () => void
  onNutritionClose: () => void
}

export function OfficeSidePanel({
  healthPanelVisible,
  smartHomePanelVisible,
  nutritionPanelVisible,
  healthData,
  onHealthClose,
  onSmartHomeClose,
  onNutritionClose
}: OfficeSidePanelProps) {
  return (
    <>
      {/* Health data panel — slides in from right */}
      <HealthPanel visible={healthPanelVisible} onClose={onHealthClose} data={healthData} />

      {/* Smart Home panel — slides in from right */}
      <SmartHomePanel visible={smartHomePanelVisible} onClose={onSmartHomeClose} />

      {/* Nutrition panel — slides in from right */}
      <NutritionPanel visible={nutritionPanelVisible} onClose={onNutritionClose} healthData={healthData} />
    </>
  )
}
