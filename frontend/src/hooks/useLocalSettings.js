import { useCallback, useEffect, useState } from 'react'
import {
  DEFAULT_API_BASE_URL,
  SETTINGS_STORAGE_KEY,
} from '../services/apiClient'

export const DEFAULT_SETTINGS = {
  apiBaseUrl: DEFAULT_API_BASE_URL,
  healthPollIntervalSec: 30,
  maxUploadSizeMb: 25,
  compactTables: false,
  autoComputeClientHash: true,
  showDemoDataNotices: true,
  theme: 'dark', // 'dark' | 'light'
  loaderDelayMs: 900, // 0 - 3000 ms smooth module loading delay
  bootSplashMs: 2200, // 0 - 4000 ms intro splash screen before entering MultiDecode
}

function readStoredSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function useLocalSettings() {
  const [settings, setSettings] = useState(readStoredSettings)

  useEffect(() => {
    const activeTheme = settings.theme === 'light' ? 'light' : 'dark'
    document.documentElement.classList.remove('dark', 'light')
    document.documentElement.classList.add(activeTheme)
  }, [settings.theme])

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === SETTINGS_STORAGE_KEY) {
        setSettings(readStoredSettings())
      }
    }
    const handleCustom = () => {
      setSettings(readStoredSettings())
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('multidecode:settings-updated', handleCustom)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('multidecode:settings-updated', handleCustom)
    }
  }, [])

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next))
        window.dispatchEvent(new Event('multidecode:settings-updated'))
      } catch {
        // Ignore storage quota issues
      }
      return next
    })
  }, [])

  const resetSettings = useCallback(() => {
    try {
      localStorage.removeItem(SETTINGS_STORAGE_KEY)
      window.dispatchEvent(new Event('multidecode:settings-updated'))
    } catch {
      // Ignore storage issues
    }
    setSettings(DEFAULT_SETTINGS)
  }, [])

  return { settings, updateSettings, resetSettings }
}
