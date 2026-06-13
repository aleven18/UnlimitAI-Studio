import {
  closeToast,
  success as toastSuccess,
  error as toastError,
  warning as toastWarning,
  info as toastInfo
} from '@cherrystudio/ui/components/primitives/toast'
import { notificationQueue } from '@renderer/queue/NotificationQueue'
import type { Notification } from '@renderer/types/notification'
import { isFocused } from '@renderer/utils/window'
import React, { createContext, useCallback, useEffect, useMemo, use } from 'react'

const typeToToastMap: Record<string, typeof toastSuccess> = {
  error: toastError,
  success: toastSuccess,
  warning: toastWarning,
  info: toastInfo,
  progress: toastInfo,
  action: toastInfo
}

type NotificationContextType = {
  open: (config: {
    title: React.ReactNode
    description?: React.ReactNode
    type?: string
    key?: string
    onClose?: () => void
  }) => string
  destroy: (key: string) => void
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined)

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    const listener = async (notification: Notification) => {
      // 判断是否需要系统通知
      if (notification.channel === 'system' || !isFocused()) {
        void window.api.notification.send(notification)
        return
      }
      return new Promise<void>((resolve) => {
        const toastFn = typeToToastMap[notification.type] || toastInfo
        toastFn({
          title: notification.title,
          description:
            notification.message.length > 50 ? notification.message.slice(0, 47) + '...' : notification.message,
          key: notification.id,
          onClose: resolve
        })
      })
    }
    notificationQueue.subscribe(listener)
    return () => notificationQueue.unsubscribe(listener)
  }, [])

  const open = useCallback(
    (config: {
      title: React.ReactNode
      description?: React.ReactNode
      type?: string
      key?: string
      onClose?: () => void
    }) => {
      const toastFn = typeToToastMap[config.type || 'info'] || toastInfo
      return toastFn({
        title: config.title,
        description: config.description,
        key: config.key,
        onClose: config.onClose
      })
    },
    []
  )

  const destroy = useCallback((key: string) => {
    closeToast(key)
  }, [])

  const value = useMemo(
    () => ({
      open,
      destroy
    }),
    [open, destroy]
  )

  return <NotificationContext value={value}>{children}</NotificationContext>
}

export const useNotification = () => {
  const ctx = use(NotificationContext)
  if (!ctx) throw new Error('useNotification must be used within a NotificationProvider')
  return ctx
}
