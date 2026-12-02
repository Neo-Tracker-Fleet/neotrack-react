import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { API_BASE, USE_MOCK_API } from './api/client'
import './index.css'
import './styles/chart-animations.css'

async function enableMocking() {
  if (!USE_MOCK_API) {
    console.info(`[api] VITE_API_BASE is set (${API_BASE}); using the real backend.`)
    return
  }
  const { worker } = await import('./mocks/browser')
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: { url: '/mockServiceWorker.js' },
  })
  console.info('[api] Mock API enabled.')
}

enableMocking()
  .catch((error) => console.error('[api] Mock API failed to start', error))
  .finally(() => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    )
  })