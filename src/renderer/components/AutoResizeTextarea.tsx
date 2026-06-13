import type { CSSProperties, Ref } from 'react'
import React, { useCallback, useEffect, useImperativeHandle, useRef } from 'react'

/**
 * Mimics antd's TextAreaRef interface so existing code that accesses
 * `ref.current?.resizableTextArea?.textArea` continues to work.
 */
export interface TextAreaRef {
  resizableTextArea?: { textArea: HTMLTextAreaElement }
  focus: (options?: FocusOptions) => void
}

export interface AutoSizeType {
  minRows?: number
  maxRows?: number
}

export interface AutoResizeTextareaProps {
  ref?: Ref<TextAreaRef>
  value?: string
  defaultValue?: string
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void
  onPaste?: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void
  onFocus?: (e: React.FocusEvent<HTMLTextAreaElement>) => void
  onClick?: (e: React.MouseEvent<HTMLTextAreaElement>) => void
  onContextMenu?: (e: React.MouseEvent<HTMLTextAreaElement>) => void
  placeholder?: string
  autoFocus?: boolean
  disabled?: boolean
  spellCheck?: boolean
  className?: string
  style?: CSSProperties
  rows?: number
  autoSize?: boolean | AutoSizeType
  variant?: string
  styles?: { textarea?: CSSProperties }
  children?: React.ReactNode
}

const ROW_HEIGHT = 22

function calculateHeight(textarea: HTMLTextAreaElement, minRows?: number, maxRows?: number): number {
  textarea.style.height = 'auto'
  const scrollHeight = textarea.scrollHeight
  const lineHeight = parseInt(getComputedStyle(textarea).lineHeight) || ROW_HEIGHT
  const paddingTop = parseInt(getComputedStyle(textarea).paddingTop) || 0
  const paddingBottom = parseInt(getComputedStyle(textarea).paddingBottom) || 0

  let minHeight = 0
  let maxHeight = Infinity

  if (minRows !== undefined) {
    minHeight = paddingTop + paddingBottom + lineHeight * minRows
  }
  if (maxRows !== undefined) {
    maxHeight = paddingTop + paddingBottom + lineHeight * maxRows
  }

  return Math.max(minHeight, Math.min(scrollHeight, maxHeight))
}

export const AutoResizeTextarea: React.FC<AutoResizeTextareaProps> = ({
  ref,
  value,
  defaultValue,
  onChange,
  onKeyDown,
  onPaste,
  onFocus,
  onClick,
  onContextMenu,
  placeholder,
  autoFocus,
  disabled,
  spellCheck,
  className,
  style,
  rows,
  autoSize,
  variant,
  styles,
  children
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const resizeToFit = useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return

    if (!autoSize) {
      // When autoSize is false, don't auto-resize
      return
    }

    const config: AutoSizeType = typeof autoSize === 'object' ? autoSize : {}
    const newHeight = calculateHeight(textarea, config.minRows, config.maxRows)
    textarea.style.height = `${newHeight}px`
    textarea.style.overflowY = config.maxRows !== undefined && textarea.scrollHeight > newHeight ? 'auto' : 'hidden'
  }, [autoSize])

  // Auto-resize on value change
  useEffect(() => {
    resizeToFit()
  }, [value, resizeToFit])

  // Initial resize on mount
  useEffect(() => {
    resizeToFit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useImperativeHandle(
    ref,
    (): TextAreaRef => ({
      resizableTextArea: textareaRef.current ? { textArea: textareaRef.current } : undefined,
      focus: (options?: FocusOptions) => {
        textareaRef.current?.focus(options)
      }
    }),
    []
  )

  const mergedStyle: CSSProperties = {
    resize: 'none',
    overflow: 'auto',
    ...styles?.textarea,
    ...style
  }

  // When variant is borderless, remove border
  if (variant === 'borderless') {
    mergedStyle.border = 'none'
    mergedStyle.boxShadow = 'none'
  }

  return (
    <textarea
      ref={textareaRef}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onFocus={onFocus}
      onClick={onClick}
      onContextMenu={onContextMenu}
      placeholder={placeholder}
      autoFocus={autoFocus}
      disabled={disabled}
      spellCheck={spellCheck}
      className={className}
      style={mergedStyle}
      rows={rows}
    />
  )
}

export default AutoResizeTextarea
