import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LoadingState } from './components/ui/LoadingState'
import { ToastProvider } from './components/ui/ToastProvider'
import { DashboardLayout } from './layouts/DashboardLayout'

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

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0F19] p-6">
      <div className="w-full max-w-xl">
        <LoadingState
          title="กำลังโหลดโมดูล..."
          description="กำลังเตรียมพื้นที่ทำงานวิเคราะห์นิติวิทยาศาสตร์ดิจิทัล"
        />
      </div>
    </div>
  )
}

export function App() {
  return (
    <ToastProvider>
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
