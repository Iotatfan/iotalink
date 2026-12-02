import { BrowserRouter } from 'react-router-dom'
import './index.css'
import { AppRouter } from './router'
import { getApiBaseUrl } from './lib/config'

function App() {
  const apiBaseUrl = getApiBaseUrl(import.meta.env.VITE_API_BASE_URL)

  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col">
        <AppRouter apiBaseUrl={apiBaseUrl} />
      </div>
    </BrowserRouter>
  )
}

export default App
