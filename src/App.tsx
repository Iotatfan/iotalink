import { useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import { AppRouter } from './router'
import { getApiBaseUrl } from './lib/config'

function themePreference(value: string | undefined) {
  return value === 'light' || value === 'dark' ? value : 'system'
}

function App() {
  const apiBaseUrl = getApiBaseUrl(import.meta.env.VITE_API_BASE_URL)
  const [theme, setTheme] = useState(() => themePreference(document.documentElement.dataset.theme))

  function changeTheme(value: string) {
    const preference = themePreference(value)
    const root = document.documentElement
    setTheme(preference)

    if (preference === 'system') {
      delete root.dataset.theme
    } else {
      root.dataset.theme = preference
    }

    try {
      localStorage.setItem('iotalink.theme', preference)
    } catch {
      // The selected theme still applies for this page when storage is unavailable.
    }
  }

  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col">
        <header className="mx-auto flex w-full max-w-4xl justify-end px-4 pt-4 sm:px-6 lg:px-8">
          <label className="flex items-center gap-2 text-sm font-medium text-heading">
            Theme
            <select
              value={theme}
              onChange={(event) => changeTheme(event.target.value)}
              className="min-h-11 rounded-lg border border-control-border bg-control px-3 text-sm text-body focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </header>
        <AppRouter apiBaseUrl={apiBaseUrl} />
      </div>
    </BrowserRouter>
  )
}

export default App
