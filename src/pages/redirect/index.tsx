import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { replaceLocation } from '../../lib/navigation'

type ShortLinkLoaderProps = {
  apiBaseUrl: string
}

const actionClassName = 'focus-inset inline-flex min-h-11 min-w-11 items-center justify-center px-4 py-2 text-base font-semibold'
const primaryActionClassName = `${actionClassName} bg-primary text-on-primary [--inset-focus-color:var(--theme-on-primary)] hover:bg-primary-hover`

export function ShortLinkLoader({ apiBaseUrl }: ShortLinkLoaderProps) {
  const { short_code } = useParams<{ short_code?: string }>()
  const destination = getDestination(apiBaseUrl, short_code)
  return <RedirectStatus key={destination} destination={destination} />
}

function getDestination(apiBaseUrl: string, code?: string) {
  if (!code || code === '.' || code === '..') return undefined

  try {
    return `${apiBaseUrl}/shortlink/${encodeURIComponent(code)}`
  } catch {
    return undefined
  }
}

function RedirectStatus({ destination }: { destination?: string }) {
  const [navigationFailed, setNavigationFailed] = useState(false)
  const isOpening = Boolean(destination) && !navigationFailed

  useEffect(() => {
    if (!destination) return

    const timer = window.setTimeout(() => {
      try {
        replaceLocation(destination)
      } catch {
        setNavigationFailed(true)
      }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [destination])

  let statusMessage = 'If nothing happens, you can open the link manually.'
  if (navigationFailed) statusMessage = 'The link didn’t open automatically. Try opening it manually.'
  if (!destination) statusMessage = 'This link looks incomplete. Check the address or ask the sender for a new link.'

  return (
    <main className="flex-1 px-4 pb-10 pt-10 sm:px-6 sm:pt-16">
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-6 sm:mb-8">
          <p className="mb-2 text-sm font-semibold tracking-wide text-accent">Iotalink</p>
          <h1 id="redirect-title" className="text-3xl leading-tight font-semibold tracking-tight text-heading sm:text-4xl">
            {isOpening ? 'Opening your link' : 'Link didn’t open'}
          </h1>
        </header>

        <section aria-labelledby="redirect-title" className="border border-divider bg-surface p-4 sm:p-6">
          <p role="status" className="flex min-h-10 items-start gap-3 text-sm text-muted sm:min-h-5">
            {isOpening ? (
              <span aria-hidden="true" className="size-5 shrink-0 rounded-full border-2 border-divider border-t-accent motion-safe:animate-spin" />
            ) : null}
            {statusMessage}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            {destination ? (
              <a className={primaryActionClassName} href={destination}>Open link manually</a>
            ) : null}
            <Link
              to="/"
              className={destination
                ? `${actionClassName} border border-control-border bg-control text-accent hover:bg-accent-tint`
                : primaryActionClassName}
            >
              Shorten a link
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
