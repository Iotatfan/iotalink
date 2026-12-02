import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { replaceLocation } from '../../lib/navigation'

type ShortLinkLoaderProps = {
  apiBaseUrl: string
}

export function ShortLinkLoader({ apiBaseUrl }: ShortLinkLoaderProps) {
  const { short_code } = useParams<{ short_code?: string }>()
  const [error, setError] = useState(() => 
    short_code ? '' : 'No short code was provided.'
  )

  useEffect(() => {
    if (!short_code) {
      return
    }

    try {
      replaceLocation(`${apiBaseUrl}/shortlink/${encodeURIComponent(short_code)}`)
    } catch (err) {
      const timer = window.setTimeout(() => {
        setError(err instanceof Error ? err.message : 'Unable to resolve this short link.')
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [apiBaseUrl, short_code])

  return (
    <main className="flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <section className="mx-auto w-full max-w-xl border border-divider bg-surface p-6 sm:p-8" aria-live="polite">
        <div aria-hidden="true" className="mb-4 size-6 rounded-full border-2 border-divider border-t-accent motion-safe:animate-spin" />
        <h1 className="text-2xl font-semibold tracking-tight text-heading">Opening your link</h1>
        <p className="mt-2 text-sm text-muted">{error ? '' : 'Loading your destination...'}</p>
        {error ? <p className="mt-4 text-sm font-medium text-danger">{error}</p> : null}
      </section>
    </main>
  )
}
