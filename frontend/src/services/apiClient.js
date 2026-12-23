export const DEFAULT_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export const SETTINGS_STORAGE_KEY = 'multidecode.settings.v1'

export function getApiBaseUrl() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.apiBaseUrl && typeof parsed.apiBaseUrl === 'string') {
        return parsed.apiBaseUrl.replace(/\/+$/, '')
      }
    }
  } catch {
    // Fallback to default URL if storage is inaccessible
  }
  return DEFAULT_API_BASE_URL.replace(/\/+$/, '')
}

export async function apiRequest(path, options = {}) {
  const baseUrl = options.baseUrl
    ? options.baseUrl.replace(/\/+$/, '')
    : getApiBaseUrl()
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = `${baseUrl}${normalizedPath}`

  const controller = new AbortController()
  const timeoutMs = options.timeoutMs ?? 8000
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  const startedAt = performance.now()
  try {
    const response = await fetch(url, {
      method: options.method || 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'MultiDecode-Client',
        ...(options.headers || {}),
      },
      body: options.body,
      signal: controller.signal,
    })

    const latencyMs = Math.round(performance.now() - startedAt)
    const contentType = response.headers.get('content-type') || ''
    const payload = contentType.includes('application/json')
      ? await response.json()
      : await response.text()

    if (!response.ok) {
      const detail =
        typeof payload === 'object' && payload !== null
          ? payload.detail || payload.message || `HTTP ${response.status}`
          : `HTTP ${response.status}`
      const error = new Error(detail)
      error.status = response.status
      error.latencyMs = latencyMs
      throw error
    }

    return { data: payload, status: response.status, latencyMs, url }
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutError = new Error(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s`,
      )
      timeoutError.code = 'TIMEOUT'
      throw timeoutError
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
  }
}

export function checkBackendHealth(baseUrl) {
  return apiRequest('/api/health', { baseUrl, timeoutMs: 8000 })
}

export function apiUploadFormData(path, formData, options = {}) {
  return apiRequest(path, {
    method: 'POST',
    body: formData,
    timeoutMs: options.timeoutMs ?? 30000,
    ...options,
  })
}
