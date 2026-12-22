import { Suspense, lazy, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { BootSplashScreen } from './components/ui/BootSplashScreen'
import { LoadingState } from './components/ui/LoadingState'
import { ToastProvider } from './components/ui/ToastProvider'
import { DashboardLayout } from './layouts/DashboardLayout'
import { SETTINGS_STORAGE_KEY } from './services/apiClient'

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const ImageAnalysisPage = lazy(() =>
  import('./pages/ImageAnalysisPage').then((m) => ({
    default: m.ImageAnalysisPage,
  })),
)
const AudioAnalysisPage = lazy(() =>
  import('./pages/AudioAnalysisPage').then((m) => ({
    default: m.AudioAnalysisPage,
  })),
)
const SteganographyPage = lazy(() =>
  import('./pages/SteganographyPage').then((m) => ({
    default: m.SteganographyPage,
  })),
)
const CipherDecoderPage = lazy(() =>
  import('./pages/CipherDecoderPage').then((m) => ({
    default: m.CipherDecoderPage,
  })),
)
const FileForensicsPage = lazy(() =>
  import('./pages/FileForensicsPage').then((m) => ({
    default: m.FileForensicsPage,
  })),
)
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
)
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)

function readInitialSplashMs() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return 2200
    const parsed = JSON.parse(raw)
    if (typeof parsed?.bootSplashMs === 'number') {
      return Math.max(0, parsed.bootSplashMs)
    }
  } catch {
    // Fallback to default splash duration
  }
  return 2200
}

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0F19] p-6">
      <div className="w-full max-w-2xl">
        <LoadingState
          title="กำลังเริ่มต้นระบบ MultiDecode..."
          description="กำลังเตรียมพื้นที่ทำงานวิเคราะห์นิติวิทยาศาสตร์ดิจิทัล"
          moduleCode="MULTIDECODE :: BOOT_INIT"
        />
      </div>
    </div>
  )
}

export function App() {
  const [splashMs, setSplashMs] = useState(readInitialSplashMs)
  const [showSplash, setShowSplash] = useState(() => readInitialSplashMs() > 0)
  const [splashKey, setSplashKey] = useState(0)

  useEffect(() => {
    const handleReplay = () => {
      const nextMs = readInitialSplashMs()
      setSplashMs(nextMs > 0 ? nextMs : 2200)
      setSplashKey((prev) => prev + 1)
      setShowSplash(true)
    }
    window.addEventListener('multidecode:replay-splash', handleReplay)
    return () =>
      window.removeEventListener('multidecode:replay-splash', handleReplay)
  }, [])

  return (
    <ToastProvider>
      {showSplash && (
        <BootSplashScreen
          key={splashKey}
          durationMs={splashMs}
          onFinish={() => setShowSplash(false)}
        />
      )}
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route element={<DashboardLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/image-analysis" element={<ImageAnalysisPage />} />
              <Route path="/audio-analysis" element={<AudioAnalysisPage />} />
              <Route path="/steganography" element={<SteganographyPage />} />
              <Route path="/cipher-decoder" element={<CipherDecoderPage />} />
              <Route path="/file-forensics" element={<FileForensicsPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ToastProvider>
  )
}

export default App
