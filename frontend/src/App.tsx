import { useEffect, useState } from 'react';
import { resolvePanelMode, type PanelMode } from './domain/panel';
import { LiveApp } from './components/LiveApp';
import { DemoApp } from './components/DemoApp';
import { PanelToolsProvider } from './components/PanelTools';
import { initTelegram } from './integrations/telegram';

const modeKey = 'agrosponge-mode';

export default function App() {
  useEffect(() => { void initTelegram(); }, []);
  const [mode, setMode] = useState<PanelMode>(() => {
    let savedMode: string | null = null;
    try { savedMode = localStorage.getItem(modeKey); } catch { /* Storage can be unavailable. */ }
    return resolvePanelMode(location.search, savedMode, !!import.meta.env.VITE_API_BASE_URL);
  });

  function changeMode(next: PanelMode) {
    try { localStorage.setItem(modeKey, next); } catch { /* The URL also records the mode. */ }
    const url = new URL(location.href);
    url.searchParams.set('mode', next);
    history.replaceState(null, '', url);
    setMode(next);
  }

  return <PanelToolsProvider mode={mode} onMode={changeMode}>
    {mode === 'live' ? <LiveApp /> : <DemoApp />}
  </PanelToolsProvider>;
}
