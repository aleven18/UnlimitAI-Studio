import { Avatar, AvatarFallback, Combobox, type ComboboxOption } from '@cherrystudio/ui'
import ModelAvatar from '@renderer/components/Avatar/ModelAvatar'
import { getModelUniqId } from '@renderer/services/ModelService'
import type { Model, Provider } from '@renderer/types'
import { matchKeywordsInString } from '@renderer/utils'
import { getFancyProviderName } from '@renderer/utils/naming'
import sortBy from 'lodash/sortBy'
import { memo, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

interface ModelSelectorProps {
  providers?: Provider[]
  predicate?: (model: Model) => boolean
  grouped?: boolean
  showAvatar?: boolean
  showSuffix?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  width?: string | number
  disabled?: boolean
}

const ModelSelector = ({
  providers,
  predicate,
  grouped = true,
  showAvatar = true,
  showSuffix = true,
  value,
  onChange,
  placeholder,
  width,
  disabled,
  ...props
}: ModelSelectorProps) => {
  const { t } = useTranslation()

  const options: ComboboxOption[] = useMemo(() => {
    if (!providers) return []

    return providers.flatMap((p) => {
      const fancyName = getFancyProviderName(p)
      return sortBy(p.models, 'name')
        .filter((model) => predicate?.(model) ?? true)
        .map((m) => ({
          value: getModelUniqId(m),
          label: `${m.name}${showSuffix ? ` | ${fancyName}` : ''}`
        }))
    })
  }, [providers, predicate, showSuffix])

  return (
    <Combobox
      value={value}
      onChange={onChange}
      options={options}
      searchable
      filterOption={(option, search) => matchKeywordsInString(search, option.label)}
      placeholder={placeholder}
      width={width}
      disabled={disabled}
    />
  )
}

export default memo(ModelSelector)

/**
 * 用于 antd Select 组件的 filterOption，统一搜索行为：
 * - 优先使用 title 匹配
 * - 其次使用 label 匹配
 * - 最后使用 value 匹配
 *
 * @param input 用户输入的搜索字符串
 * @param option Select 选项对象，包含 label 或 value
 * @returns 是否匹配
 */
export function modelSelectFilter(input: string, option: unknown): boolean {
  const target =
    typeof option?.title === 'string'
      ? option.title
      : typeof option?.label === 'string'
        ? option.label
        : typeof option?.value === 'string'
          ? option.value
          : ''
  return matchKeywordsInString(input, target)
}
