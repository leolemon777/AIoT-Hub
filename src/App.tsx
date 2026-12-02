import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import HomeDashboard from './pages/HomeDashboard';
import UnitDetailPage from './pages/UnitDetailPage';
import ImprovementModulePage from './pages/ImprovementModulePage';
import HardwareStandardPage from './pages/HardwareStandardPage';
import LogisticsPage from './pages/LogisticsPage';

const WastewaterPage = lazy(() => import('./pages/WastewaterPage'));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomeDashboard />} />
          <Route path="unit/:unitId" element={<UnitDetailPage />} />
          <Route path="module/:modKey" element={<ImprovementModulePage />} />
          <Route path="standard/:stdKey" element={<HardwareStandardPage />} />
          <Route path="logistics" element={<LogisticsPage />} />
          <Route path="wastewater" element={<Suspense fallback={<div role="status">正在打开污水站…</div>}><WastewaterPage /></Suspense>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
