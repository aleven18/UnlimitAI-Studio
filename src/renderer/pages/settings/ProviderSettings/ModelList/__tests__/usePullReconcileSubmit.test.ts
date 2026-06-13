import type { Model } from '@shared/data/types/model'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { usePullReconcileSubmit } from '../usePullReconcileSubmit'

const { reconcileTriggerMock } = vi.hoisted(() => ({
  reconcileTriggerMock: vi.fn()
}))

vi.mock('@data/hooks/useDataApi', () => ({
  useMutation: () => ({
    trigger: reconcileTriggerMock,
    isLoading: false
  })
}))

vi.mock('../modelSync', () => ({
  toCreateModelDto: (providerId: string, model: Model) => ({
    providerId,
    modelId: model.apiModelId ?? model.id.split('::').at(-1) ?? model.id,
    name: model.name,
    group: model.group
  })
}))

vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: vi.fn() },
  useTranslation: () => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key}:${JSON.stringify(values)}` : key)
  })
}))

describe('usePullReconcileSubmit', () => {
  beforeEach(() => {
    reconcileTriggerMock.mockReset()
    reconcileTriggerMock.mockResolvedValue([])
    window.toast = {
      success: vi.fn(),
      error: vi.fn()
    } as unknown as typeof window.toast
  })

  it('applies pull reconcile through a single reconcile call with the full diff', async () => {
    const onApplyCommitted = vi.fn()
    const { result } = renderHook(() => usePullReconcileSubmit({ providerId: 'unlimitai', onApplyCommitted }))
    const toAdd = Array.from(
      { length: 3 },
      (_, index): Model =>
        ({
          id: `unlimitai::model-${index}`,
          providerId: 'unlimitai',
          apiModelId: `model-${index}`,
          name: `Model ${index}`,
          isEnabled: true,
          isHidden: false
        }) as Model
    )

    await act(async () => {
      await result.current.confirmApply({
        toAdd,
        toRemove: ['unlimitai::old-model']
      })
    })

    expect(reconcileTriggerMock).toHaveBeenCalledTimes(1)
    expect(reconcileTriggerMock).toHaveBeenCalledWith({
      params: { providerId: 'unlimitai' },
      body: {
        toAdd: [
          { providerId: 'unlimitai', modelId: 'model-0', name: 'Model 0', group: undefined },
          { providerId: 'unlimitai', modelId: 'model-1', name: 'Model 1', group: undefined },
          { providerId: 'unlimitai', modelId: 'model-2', name: 'Model 2', group: undefined }
        ],
        toRemove: ['unlimitai::old-model']
      }
    })
    expect(onApplyCommitted).toHaveBeenCalled()
    expect(window.toast.success).toHaveBeenCalled()
    expect(window.toast.error).not.toHaveBeenCalled()
  })

  it('surfaces reconcile failure without committing the drawer', async () => {
    reconcileTriggerMock.mockRejectedValueOnce(new Error('reconcile failed'))
    const onApplyCommitted = vi.fn()
    const { result } = renderHook(() => usePullReconcileSubmit({ providerId: 'unlimitai', onApplyCommitted }))

    await act(async () => {
      await result.current.confirmApply({
        toAdd: [],
        toRemove: ['unlimitai::old-model']
      })
    })

    expect(reconcileTriggerMock).toHaveBeenCalled()
    expect(onApplyCommitted).not.toHaveBeenCalled()
    expect(window.toast.error).toHaveBeenCalledWith('settings.models.manage.sync_pull_failed')
  })

  it('keeps the drawer dirty on rejection of a large payload — no partial commit', async () => {
    // Pre-C4 the renderer chunked toAdd via MODELS_BATCH_MAX_ITEMS, so a
    // 2nd-chunk failure left the user with the 1st chunk's adds persisted
    // and a confusing toast. After C4 the renderer sends one atomic POST
    // /providers/:id/models:reconcile; any rejection (mid-server or up-front
    // validation) must roll back to the pre-confirm state and skip the
    // onApplyCommitted callback. This pins the atomic guarantee.
    reconcileTriggerMock.mockRejectedValueOnce(new Error('reconcile rejected'))
    const onApplyCommitted = vi.fn()
    const { result } = renderHook(() => usePullReconcileSubmit({ providerId: 'unlimitai', onApplyCommitted }))

    const largeToAdd = Array.from(
      { length: 1200 },
      (_, index): Model =>
        ({
          id: `unlimitai::model-${index}`,
          providerId: 'unlimitai',
          apiModelId: `model-${index}`,
          name: `Model ${index}`,
          isEnabled: true,
          isHidden: false
        }) as Model
    )

    await act(async () => {
      await result.current.confirmApply({
        toAdd: largeToAdd,
        toRemove: ['unlimitai::old-model-1', 'unlimitai::old-model-2']
      })
    })

    expect(reconcileTriggerMock).toHaveBeenCalledTimes(1)
    expect(reconcileTriggerMock.mock.calls[0][0]).toMatchObject({
      params: { providerId: 'unlimitai' },
      body: {
        toRemove: ['unlimitai::old-model-1', 'unlimitai::old-model-2']
      }
    })
    expect(reconcileTriggerMock.mock.calls[0][0].body.toAdd).toHaveLength(1200)
    expect(onApplyCommitted).not.toHaveBeenCalled()
    expect(window.toast.success).not.toHaveBeenCalled()
    expect(window.toast.error).toHaveBeenCalledWith('settings.models.manage.sync_pull_failed')
  })
})
