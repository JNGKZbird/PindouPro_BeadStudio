// @author JNGKZbird
import { useEffect, useState } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { WorkshopPage } from '@/workshop/WorkshopPage';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    window.electronAPI?.getAppState('theme').then((saved: string) => {
      if (saved === 'light') {
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.add('dark');
      }
    });
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <div className="h-screen flex items-center justify-center bg-white dark:bg-surface-900">
        <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <HashRouter>
        <Routes>
          <Route path="/" element={<AppShell />} />
          <Route path="/workshop" element={<WorkshopPage />} />
        </Routes>
      </HashRouter>
    </ErrorBoundary>
  );
}
