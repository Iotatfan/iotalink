import { BrowserRouter } from 'react-router-dom'
import './index.css'
import { AppRouter } from './router'
import { getApiBaseUrl } from './lib/config'

function App() {
  const apiBaseUrl = getApiBaseUrl(import.meta.env.VITE_API_BASE_URL)

  return (
    <BrowserRouter>
      <AppRouter apiBaseUrl={apiBaseUrl} />
    </BrowserRouter>
  )
}

export default App
