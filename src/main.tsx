import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadRuntimeConfig, getRuntimeConfig } from './lib/config'
import { initFirebaseFromConfig } from './lib/firebase'

// Chaves de acesso são digitadas aqui: nunca usar o app sem criptografia.
if (location.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  location.replace(location.href.replace(/^http:/, 'https:'))
}

async function bootstrap() {
  await loadRuntimeConfig()
  initFirebaseFromConfig(getRuntimeConfig().firebase)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

bootstrap()
