import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { DesktopLayout } from '@/components/DesktopLayout'
import Home from '@/pages/Home'
import DesktopHome from '@/pages/DesktopHome'
import ToolPage from '@/pages/ToolPage'
import { appConfig } from '@/config/app'
import { isTauriRuntime } from '@/lib/runtime'

const isDesktop = isTauriRuntime()
const LayoutComponent = isDesktop ? DesktopLayout : Layout
const HomePage = isDesktop ? DesktopHome : Home

/** 应用路由：桌面端使用 DesktopLayout，Web 端保持原布局 */
export default function App() {
  return (
    <BrowserRouter basename={appConfig.routerBasename}>
      <Routes>
        <Route element={<LayoutComponent />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/tool/:toolId" element={<ToolPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
