import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './stylesheet/main.scss'
import App from './app'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
