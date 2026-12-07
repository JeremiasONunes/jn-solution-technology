import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Roboto hospedada no próprio site (sem pedido bloqueante ao Google Fonts)
import '@fontsource-variable/roboto'
import './styles/globals.css'
import PublicSite from './PublicSite.jsx'
import AdminBoot from './AdminBoot.jsx'

const isAdmin = window.location.pathname.startsWith('/admin')

createRoot(document.getElementById('root')).render(
  <StrictMode>{isAdmin ? <AdminBoot /> : <PublicSite />}</StrictMode>,
)
