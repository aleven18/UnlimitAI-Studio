import {
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  HelpTooltip,
  Input,
  Switch,
  Tooltip
} from '@cherrystudio/ui'
import { loggerService } from '@logger'
import AnthropicProviderListPopover from '@renderer/components/AnthropicProviderListPopover'
import { ErrorBoundary } from '@renderer/components/ErrorBoundary'
import Scrollbar from '@renderer/components/Scrollbar'
import { TopView } from '@renderer/components/TopView'
import { permissionModeCards } from '@renderer/config/agent'
import { isWin } from '@renderer/config/constant'
import { useAgents } from '@renderer/hooks/agents/useAgents'
import { useUpdateAgent } from '@renderer/hooks/agents/useUpdateAgent'
import SelectAgentBaseModelButton from '@renderer/pages/agents/components/SelectAgentBaseModelButton'
import type {
  AddAgentForm,
  AgentEntity,
  ApiModel,
  BaseAgentForm,
  PermissionMode,
  Tool,
  UpdateAgentForm
} from '@renderer/types'
import { AgentConfigurationSchema, isAgentType } from '@renderer/types'
import { parseKeyValueString, serializeKeyValueString } from '@renderer/utils/env'
import { getAnthropicSupportedProviders } from '@renderer/utils/provider'
import type { GitBashPathInfo } from '@shared/config/constant'
import { Info } from 'lucide-react'
import type { ChangeEvent, FormEvent } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const logger = loggerService.withContext('AddAgentPopup')

type AgentWithTools = AgentEntity & { tools?: Tool[] }

const buildAgentForm = (existing?: AgentWithTools): BaseAgentForm => ({
  type: existing?.type ?? 'claude-code',
  name: existing?.name ?? 'Agent',
  description: existing?.description,
  instructions: existing?.instructions,
  model: existing?.model ?? '',
  accessiblePaths: existing?.accessiblePaths ? [...existing.accessiblePaths] : [],
  allowedTools: existing?.allowedTools ? [...existing.allowedTools] : [],
  mcps: existing?.mcps ? [...existing.mcps] : [],
  configuration: AgentConfigurationSchema.parse(existing?.configuration ?? {})
})

interface ShowParams {
  agent?: AgentWithTools
  afterSubmit?: (a: AgentEntity) => void
}

interface Props extends ShowParams {
  resolve: (data: unknown) => void
}

const PopupContainer: React.FC<Props> = ({ agent, afterSubmit, resolve }) => {
  const { t } = useTranslation()
  const [open, setOpen] = useState(true)
  const loadingRef = useRef(false)
  const { addAgent } = useAgents()
  const { updateAgent } = useUpdateAgent()
  const isEditing = (agent?: AgentWithTools) => agent !== undefined

  const [form, setForm] = useState<BaseAgentForm>(() => buildAgentForm(agent))
  const [gitBashPathInfo, setGitBashPathInfo] = useState<GitBashPathInfo>({ path: null, source: null })

  useEffect(() => {
    if (open) {
      setForm(buildAgentForm(agent))
    }
  }, [agent, open])

  const checkGitBash = useCallback(async () => {
    if (!isWin) return
    try {
      const pathInfo = await window.api.system.getGitBashPathInfo()
      setGitBashPathInfo(pathInfo)
    } catch (error) {
      logger.error('Failed to check Git Bash:', error as Error)
    }
  }, [])

  useEffect(() => {
    void checkGitBash()
  }, [checkGitBash])

  const selectedPermissionMode = form.configuration?.permission_mode ?? 'default'

  const handlePickGitBash = useCallback(async () => {
    try {
      const selected = await window.api.file.select({
        title: t('agent.gitBash.pick.title', 'Select Git Bash executable'),
        filters: [{ name: 'Executable', extensions: ['exe'] }],
        properties: ['openFile']
      })

      if (!selected || selected.length === 0) {
        return
      }

      const pickedPath = selected[0].path
      const ok = await window.api.system.setGitBashPath(pickedPath)
      if (!ok) {
        window.toast.error(
          t('agent.gitBash.pick.invalidPath', 'Selected file is not a valid Git Bash executable (bash.exe).')
        )
        return
      }

      await checkGitBash()
    } catch (error) {
      logger.error('Failed to pick Git Bash path', error as Error)
      window.toast.error(t('agent.gitBash.pick.failed', 'Failed to set Git Bash path'))
    }
  }, [checkGitBash, t])

  const handleResetGitBash = useCallback(async () => {
    try {
      // Clear manual setting and re-run auto-discovery
      await window.api.system.setGitBashPath(null)
      await checkGitBash()
    } catch (error) {
      logger.error('Failed to reset Git Bash path', error as Error)
    }
  }, [checkGitBash])

  const soulEnabled = form.configuration?.soul_enabled === true

  const onSoulModeChange = useCallback((checked: boolean) => {
    setForm((prev) => {
      const prevConfig = AgentConfigurationSchema.parse(prev.configuration ?? {})
      return {
        ...prev,
        configuration: {
          ...prevConfig,
          soul_enabled: checked,
          permission_mode: checked ? 'bypassPermissions' : prevConfig.permission_mode
        }
      }
    })
  }, [])

  const onPermissionModeChange = useCallback((value: PermissionMode) => {
    setForm((prev) => {
      const parsedConfiguration = AgentConfigurationSchema.parse(prev.configuration ?? {})
      if (parsedConfiguration.permission_mode === value) {
        if (!prev.configuration) {
          return {
            ...prev,
            configuration: parsedConfiguration
          }
        }
        return prev
      }

      const nextConfig = {
        ...parsedConfiguration,
        permission_mode: value
      }

      // Disable soul mode when switching away from bypassPermissions
      if (value !== 'bypassPermissions' && parsedConfiguration.soul_enabled === true) {
        nextConfig.soul_enabled = false
      }

      return {
        ...prev,
        configuration: nextConfig
      }
    })
  }, [])

  const onNameChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({
      ...prev,
      name: e.target.value
    }))
  }, [])

  // const onDescChange = useCallback((e: ChangeEvent<HTMLTextAreaElement>) => {
  //   setForm((prev) => ({
  //     ...prev,
  //     description: e.target.value
  //   }))
  // }, [])

  const onInstChange = useCallback((e: ChangeEvent<HTMLTextAreaElement>) => {
    setForm((prev) => ({
      ...prev,
      instructions: e.target.value
    }))
  }, [])

  const [envVarsText, setEnvVarsText] = useState(() => serializeKeyValueString(form.configuration?.env_vars ?? {}))

  useEffect(() => {
    if (open) {
      setEnvVarsText(serializeKeyValueString(buildAgentForm(agent).configuration?.env_vars ?? {}))
    }
  }, [agent, open])

  const onEnvVarsChange = useCallback((e: ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value
    setEnvVarsText(text)
    const parsed = parseKeyValueString(text)
    setForm((prev) => ({
      ...prev,
      configuration: {
        ...AgentConfigurationSchema.parse(prev.configuration ?? {}),
        env_vars: parsed
      }
    }))
  }, [])

  const addAccessiblePath = useCallback(async () => {
    try {
      const selected = await window.api.file.selectFolder()
      if (!selected) {
        return
      }
      setForm((prev) => {
        if (prev.accessiblePaths.includes(selected)) {
          window.toast.warning(t('agent.session.accessible_paths.duplicate'))
          return prev
        }
        return {
          ...prev,
          accessiblePaths: [...prev.accessiblePaths, selected]
        }
      })
    } catch (error) {
      logger.error('Failed to select accessible path:', error as Error)
      window.toast.error(t('agent.session.accessible_paths.select_failed'))
    }
  }, [t])

  const removeAccessiblePath = useCallback((path: string) => {
    setForm((prev) => ({
      ...prev,
      accessiblePaths: prev.accessiblePaths.filter((item) => item !== path)
    }))
  }, [])

  // Create a temporary agentBase object for SelectAgentBaseModelButton
  const tempAgentBase: AgentEntity = useMemo(
    () => ({
      id: agent?.id ?? 'temp-creating',
      type: form.type,
      name: form.name,
      model: form.model,
      accessiblePaths: form.accessiblePaths.length > 0 ? form.accessiblePaths : ['/'],
      allowedTools: form.allowedTools ?? [],
      description: form.description,
      instructions: form.instructions,
      configuration: form.configuration,
      createdAt: agent?.createdAt ?? new Date().toISOString(),
      updatedAt: agent?.updatedAt ?? new Date().toISOString()
    }),
    [form, agent?.id, agent?.createdAt, agent?.updatedAt]
  )

  const handleModelSelect = useCallback(async (model: ApiModel) => {
    setForm((prev) => ({ ...prev, model: model.id }))
  }, [])

  const onCancel = () => {
    setOpen(false)
  }

  const onClose = () => {
    resolve({})
  }

  const onSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      if (loadingRef.current) {
        return
      }

      loadingRef.current = true

      // Additional validation check besides native HTML validation to ensure security
      if (!isAgentType(form.type)) {
        window.toast.error(t('agent.add.error.invalid_agent'))
        loadingRef.current = false
        return
      }
      if (!form.model) {
        window.toast.error(t('error.model.not_exists'))
        loadingRef.current = false
        return
      }

      if (isWin && !gitBashPathInfo.path) {
        window.toast.error(t('agent.gitBash.error.required', 'Git Bash path is required on Windows'))
        loadingRef.current = false
        return
      }

      if (isEditing(agent)) {
        if (!agent) {
          loadingRef.current = false
          throw new Error('Agent is required for editing mode')
        }

        const updatePayload = {
          id: agent.id,
          name: form.name,
          description: form.description,
          instructions: form.instructions,
          model: form.model,
          accessiblePaths: [...form.accessiblePaths],
          allowedTools: [...form.allowedTools],
          configuration: form.configuration ? { ...form.configuration } : undefined
        } satisfies UpdateAgentForm

        const result = await updateAgent(updatePayload)
        if (result) {
          logger.debug('Updated agent', result)
          afterSubmit?.(result)
        } else {
          logger.error('Update failed.')
        }
      } else {
        const newAgent = {
          type: form.type,
          name: form.name,
          description: form.description,
          instructions: form.instructions,
          model: form.model,
          accessiblePaths: [...form.accessiblePaths],
          allowedTools: [...form.allowedTools],
          configuration: form.configuration ? { ...form.configuration } : undefined
        } satisfies AddAgentForm
        const result = await addAgent(newAgent)

        if (!result.success) {
          loadingRef.current = false
          throw result.error
        }
        afterSubmit?.(result.data)
      }
      loadingRef.current = false
      setOpen(false)
    },
    [
      form.type,
      form.model,
      form.accessiblePaths,
      form.name,
      form.description,
      form.instructions,
      form.allowedTools,
      form.configuration,
      agent,
      t,
      updateAgent,
      afterSubmit,
      addAgent,
      gitBashPathInfo.path
    ]
  )

  AgentModalPopup.hide = onCancel

  return (
    <ErrorBoundary>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!v) onCancel()
        }}>
        <DialogContent className="sm:max-w-[500px]" onCloseAutoFocus={onClose}>
          <DialogHeader>
            <DialogTitle>{isEditing(agent) ? t('agent.edit.title') : t('agent.add.title')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <Scrollbar className="flex flex-col gap-4 max-h-[60vh] pr-2">
              <div className="flex gap-3">
                <div className="flex flex-col gap-2" style={{ flex: 1 }}>
                  <label className="text-sm text-[var(--color-text-1)] font-medium">
                    {t('common.name')} <span className="text-[#ff4d4f] ml-1">*</span>
                  </label>
                  <Input value={form.name} onChange={onNameChange} required />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-sm text-[var(--color-text-1)] font-medium">
                    {t('common.model')} <span className="text-[#ff4d4f] ml-1">*</span>
                  </label>
                  <AnthropicProviderListPopover
                    useWindowNavigate
                    filterProviders={getAnthropicSupportedProviders}
                    onProviderClick={() => {
                      setOpen(false)
                      resolve(undefined)
                    }}
                  />
                </div>
                <SelectAgentBaseModelButton
                  agentBase={tempAgentBase}
                  onSelect={handleModelSelect}
                  fontSize={14}
                  avatarSize={24}
                  iconSize={16}
                  buttonStyle={{
                    padding: '3px 8px',
                    width: '100%',
                    border: '1px solid var(--color-border)',
                    borderRadius: 6,
                    height: 'auto'
                  }}
                  containerClassName="flex items-center justify-between w-full"
                />
              </div>

              {isWin && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-[var(--color-text-1)] font-medium">
                      Git Bash <span className="text-[#ff4d4f] ml-1">*</span>
                    </label>
                    <HelpTooltip
                      title={t(
                        'agent.gitBash.tooltip',
                        'Git Bash is required to run agents on Windows. Install from git-scm.com if not available.'
                      )}
                    />
                  </div>
                  <div className="flex gap-2 items-center [&>input]:flex-1">
                    <Input
                      value={gitBashPathInfo.path ?? ''}
                      readOnly
                      placeholder={t('agent.gitBash.placeholder', 'Select bash.exe path')}
                    />
                    <Button size="sm" onClick={handlePickGitBash}>
                      {t('common.select', 'Select')}
                    </Button>
                    {gitBashPathInfo.source === 'manual' && (
                      <Button size="sm" onClick={handleResetGitBash}>
                        {t('common.reset', 'Reset')}
                      </Button>
                    )}
                  </div>
                  {gitBashPathInfo.path && gitBashPathInfo.source === 'auto' && (
                    <span className="text-xs text-[var(--color-text-3)]">
                      {t('agent.gitBash.autoDiscoveredHint', 'Auto-discovered')}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-[var(--color-text-1)] font-medium">
                      {t('agent.settings.soulMode.title')}
                    </label>
                    <Tooltip title={t('agent.settings.soulMode.description')} placement="right">
                      <Info size={16} className="text-foreground-400" />
                    </Tooltip>
                  </div>
                  <Switch checked={soulEnabled} size="sm" onCheckedChange={onSoulModeChange} />
                </div>
              </div>

              {!soulEnabled && (
                <div className="flex flex-col gap-2">
                  <label className="text-sm text-[var(--color-text-1)] font-medium">
                    {t('agent.settings.tooling.permissionMode.title', 'Permission mode')}{' '}
                    <span className="text-[#ff4d4f] ml-1">*</span>
                  </label>
                  <Combobox
                    value={selectedPermissionMode}
                    onChange={(value) => onPermissionModeChange(value as PermissionMode)}
                    width="100%"
                    placeholder={t('agent.settings.tooling.permissionMode.placeholder', 'Select permission mode')}
                    options={permissionModeCards.map((item) => ({
                      value: item.mode,
                      label: t(item.titleKey, item.titleFallback)
                    }))}
                  />
                  <div className="text-xs text-[var(--color-text-3)]">
                    {t('agent.settings.tooling.permissionMode.helper', 'Choose how the agent handles tool approvals.')}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <label className="text-sm text-[var(--color-text-1)] font-medium">
                    {t('agent.session.accessible_paths.label')}
                  </label>
                  <Button size="sm" onClick={addAccessiblePath}>
                    {t('agent.session.accessible_paths.add')}
                  </Button>
                </div>
                {form.accessiblePaths.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {form.accessiblePaths.map((path) => (
                      <div
                        key={path}
                        className="flex items-center justify-between gap-3 px-3 py-2 border border-[var(--color-border)] rounded-md bg-[var(--color-bg-1)]">
                        <span
                          className="flex-1 text-[13px] text-[var(--color-text-2)] overflow-hidden text-ellipsis whitespace-nowrap"
                          title={path}>
                          {path}
                        </span>
                        <Button size="sm" variant="destructive" onClick={() => removeAccessiblePath(path)}>
                          {t('common.delete')}
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-[var(--color-text-3)]">
                    {t(
                      'agent.session.accessible_paths.default_hint',
                      'A default workspace will be created automatically if not specified.'
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm text-[var(--color-text-1)] font-medium">{t('common.prompt')}</label>
                <Textarea.Input
                  rows={3}
                  value={form.instructions ?? ''}
                  onValueChange={(v) => setForm((prev) => ({ ...prev, instructions: v }))}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm text-[var(--color-text-1)] font-medium">
                  {t('agent.settings.advance.envVars.label')}
                </label>
                <Textarea.Input
                  rows={3}
                  value={envVarsText}
                  onValueChange={(text) => {
                    setEnvVarsText(text)
                    const parsed = parseKeyValueString(text)
                    setForm((prev) => ({
                      ...prev,
                      configuration: {
                        ...AgentConfigurationSchema.parse(prev.configuration ?? {}),
                        env_vars: parsed
                      }
                    }))
                  }}
                  placeholder={'API_KEY=xxx\nDEBUG=true'}
                />
                <div className="text-xs text-[var(--color-text-3)]">{t('agent.settings.advance.envVars.helper')}</div>
              </div>

              {/* <FormItem>
              <Label>{t('common.description')}</Label>
              <Textarea.Input rows={1} value={form.description ?? ''} onValueChange={(v) => setForm((prev) => ({ ...prev, description: v }))} />
            </FormItem> */}
            </Scrollbar>

            <div className="flex justify-end gap-2 p-2.5">
              <Button onClick={onCancel}>{t('common.close')}</Button>
              <Button
                variant="default"
                type="submit"
                loading={loadingRef.current}
                disabled={isWin && !gitBashPathInfo.path}>
                {isEditing(agent) ? t('common.confirm') : t('common.add')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </ErrorBoundary>
  )
}

const TopViewKey = 'AgentModalPopup'

export default class AgentModalPopup {
  static topviewId = 0
  static hide() {
    TopView.hide(TopViewKey)
  }
  static show(props: ShowParams) {
    return new Promise<void>((resolve) => {
      TopView.show(
        <PopupContainer
          {...props}
          resolve={(v) => {
            resolve(v)
            TopView.hide(TopViewKey)
          }}
        />,
        TopViewKey
      )
    })
  }
}

// Keep the old export for backward compatibility during migration
export const AgentModal = AgentModalPopup
