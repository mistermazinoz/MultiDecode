import { useCallback, useEffect, useRef, useState } from 'react'
import { checkBackendHealth } from '../services/apiClient'

export function useBackendHealth({
  apiBaseUrl,
  pollIntervalSec = 30,
  onStatusChange,
} = {}) {
  const [state, setState] = useState({
    status: 'checking', // 'checking' | 'online' | 'offline'
    data: null,
    latencyMs: null,
    lastChecked: null,
    error: null,
  })

  const mountedRef = useRef(true)
  const prevStatusRef = useRef('checking')
  const onStatusChangeRef = useRef(onStatusChange)

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange
  }, [onStatusChange])

  const checkNow = useCallback(
    async (overrideUrl) => {
      setState((prev) => ({
        ...prev,
        status: prev.status === 'online' ? 'online' : 'checking',
      }))
      try {
        const result = await checkBackendHealth(overrideUrl || apiBaseUrl)
        if (!mountedRef.current) return null
        const next = {
          status: 'online',
          data: result.data,
          latencyMs: result.latencyMs,
          lastChecked: new Date().toISOString(),
          error: null,
        }
        setState(next)
        if (prevStatusRef.current !== 'online') {
          prevStatusRef.current = 'online'
          onStatusChangeRef.current?.(next)
        }
        return next
      } catch (err) {
        if (!mountedRef.current) return null
        const next = {
          status: 'offline',
          data: null,
          latencyMs: null,
          lastChecked: new Date().toISOString(),
          error: err.message || 'Unable to reach FastAPI backend',
        }
        setState(next)
        if (prevStatusRef.current !== 'offline') {
          prevStatusRef.current = 'offline'
          onStatusChangeRef.current?.(next)
        }
        return next
      }
    },
    [apiBaseUrl],
  )

  useEffect(() => {
    mountedRef.current = true
    const initTimer = setTimeout(() => {
      checkNow()
    }, 0)

    if (!pollIntervalSec || pollIntervalSec <= 0) {
      return () => {
        mountedRef.current = false
        clearTimeout(initTimer)
      }
    }

    const intervalId = setInterval(() => {
      checkNow()
    }, pollIntervalSec * 1000)

    return () => {
      mountedRef.current = false
      clearTimeout(initTimer)
      clearInterval(intervalId)
    }
  }, [checkNow, pollIntervalSec])

  return { ...state, refresh: checkNow }
}
