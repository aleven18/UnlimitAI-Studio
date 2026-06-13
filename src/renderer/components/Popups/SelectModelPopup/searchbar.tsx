import { Input, RowFlex } from '@cherrystudio/ui'
import React, { memo, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface SelectModelSearchBarProps {
  onSearch: (text: string) => void
}

const SelectModelSearchBar: React.FC<SelectModelSearchBarProps> = ({ onSearch }) => {
  const { t } = useTranslation()
  const [searchText, setSearchText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleTextChange = useCallback(
    (text: string) => {
      setSearchText(text)
      onSearch(text)
    },
    [onSearch]
  )

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [])

  return (
    <RowFlex className="mt-[5px] px-3">
      <Input
        ref={inputRef}
        placeholder={t('models.search.placeholder')}
        value={searchText}
        onChange={(e) => handleTextChange(e.target.value)}
        autoFocus
        spellCheck={false}
        onKeyDown={(e) => {
          // 防止上下键移动光标
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Enter') {
            e.preventDefault()
          }
        }}
      />
    </RowFlex>
  )
}

export default memo(SelectModelSearchBar)
