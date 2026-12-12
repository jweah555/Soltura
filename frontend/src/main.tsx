import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'
import { ApiError } from './api'
import App from './App'
import { ServerStatus } from './components/ServerStatus'
import { getSession, subscribe } from './session'

const queryClient = new QueryClient({
  defaultOptions: {
    mutations: { networkMode: 'always' },
    queries: {
      networkMode: 'always',
      retry: (failures, error) =>
        failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
})

subscribe(() => {
  if (!getSession()) queryClient.clear()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <ServerStatus />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
