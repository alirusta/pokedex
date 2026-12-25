import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import { App } from './App'
import { initDialogScrollLock } from './utils/dialogScrollLock'

// Stop the page behind any open modal dialog from scrolling (incl. iOS Safari)
initDialogScrollLock()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
