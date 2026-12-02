import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/react/collapsible'
import { type FormEvent, useState } from 'react'
import { parseHttpUrl } from '../../lib/config'
import { type CreateShortLinkRequest, readShortLinkResponse, validateCustomCode } from '../../lib/shortlink'

type ShortenerPageProps = {
  apiBaseUrl: string
}



export function ShortenerPage({ apiBaseUrl }: ShortenerPageProps) {
  const [originalUrl, setOriginalUrl] = useState('')
  const [customUrl, setCustomUrl] = useState('')
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false)
  const [customError, setCustomError] = useState('')
  const [shortenedUrl, setShortenedUrl] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [copyState, setCopyState] = useState('Copy')
  const [expiredAt, setExpiredAt] = useState('')
  const [selectedExpiryDays, setSelectedExpiryDays] = useState(10)

  const EXPIRY_TIME = [
    {
      "text": "10 Days",
      "value": "10"
    },
    {
      "text": "15 Days",
      "value": "15"
    },
    {
      "text": "30 Days",
      "value": "30"
    }
  ]

  const handleCopy = async () => {
    if (!shortenedUrl) {
      return
    }

    try {
      await navigator.clipboard.writeText(shortenedUrl)
      setCopyState('Copied!')
      window.setTimeout(() => setCopyState('Copy'), 2000)
    } catch {
      setCopyState('Failed')
      window.setTimeout(() => setCopyState('Copy'), 2000)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setError('')
    setShortenedUrl('')
    setExpiredAt('')
    const validationError = validateCustomCode(customUrl)
    setCustomError(validationError)
    if (validationError) {
      setShowAdvancedOptions(true)
      return
    }

    let normalizedUrl: string
    try {
      normalizedUrl = parseHttpUrl(originalUrl)
    } catch {
      setError('Please enter an absolute HTTP(S) URL to shorten.')
      return
    }
    if (!Number.isInteger(selectedExpiryDays) || selectedExpiryDays < 1 || selectedExpiryDays > 365) {
      setError('Expiry must be between 1 and 365 days.')
      return
    }

    setIsLoading(true)

    try {
      const request: CreateShortLinkRequest = {
        original_url: normalizedUrl,
        expiry_days: selectedExpiryDays,
        ...(customUrl.trim() ? { custom_url: customUrl.trim() } : {}),
      }
      const response = await fetch(`${apiBaseUrl}/shortlink`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      })
      const result = await readShortLinkResponse(response, window.location.origin)
      setShortenedUrl(result.url)
      setExpiredAt(result.expiredAt)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while shortening the URL.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <section className="mx-auto flex w-full max-w-4xl flex-col p-8 backdrop-blur sm:p-10" aria-labelledby="shortener-title">
        <div className="mb-8 text-center">
          <p className="mb-3 inline-flex rounded-full bg-accent-tint px-3 py-1 text-sm font-semibold text-accent">
            URL Shortener
          </p>
          <h1 id="shortener-title" className="text-3xl font-semibold tracking-tight text-heading sm:text-4xl">
            Shorten your link in seconds
          </h1>
        </div>

        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
          <label className="sr-only" htmlFor="original-url">
            Original URL
          </label>
          <input
            id="original-url"
            name="original-url"
            type="url"
            placeholder="https://example.com"
            value={originalUrl}
            onChange={(event) => setOriginalUrl(event.target.value)}
            className="w-full rounded-2xl border border-control-border bg-control px-4 py-3 text-base shadow-sm placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          />
          <div className="mx-auto mt-8 flex w-full max-w-2xl flex-col rounded-3xl border border-divider bg-surface p-8 shadow-panel sm:p-10">
            <Collapsible open={showAdvancedOptions} onOpenChange={setShowAdvancedOptions} className="flex flex-col">
              <CollapsibleTrigger
                type="button"
                className="mb-4 min-h-11 min-w-11 self-start py-1 text-base font-medium text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
              >
                Advanced Options
              </CollapsibleTrigger>
              <CollapsiblePanel keepMounted>
                <label htmlFor="custom-url" className="mb-3 block text-base font-semibold">Custom URL</label>
                <input
                  id="custom-url"
                  name="custom_url"
                  type="text"
                  placeholder="Optional custom URL"
                  value={customUrl}
                  onChange={(event) => { setCustomUrl(event.target.value); setCustomError('') }}
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-describedby={customError ? 'custom-url-help custom-url-error' : 'custom-url-help'}
                  aria-invalid={Boolean(customError)}
                  className="w-full rounded-2xl border border-control-border bg-control px-4 py-3 text-base shadow-sm placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                />
                <p id="custom-url-help" className="mb-3 mt-2 text-sm text-muted">Up to 10 letters or numbers</p>
                {customError ? <p id="custom-url-error" className="mb-3 text-sm font-medium text-danger" role="alert">{customError}</p> : null}
              </CollapsiblePanel>
            </Collapsible>
            <div className='flex flex-col'>
              <label htmlFor="expires" className='mb-3 inline-flex py-1 text-base font-semibold'>
                Expires in
              </label>

              <select id="expires"
                className="w-full rounded-2xl border border-control-border bg-control px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                value={selectedExpiryDays}
                onChange={(event) => setSelectedExpiryDays(Number(event.target.value))}
              >
                {EXPIRY_TIME.map((exp) => (
                  <option
                    className='mx-auto text-base rounded-3xl'
                    value={exp.value} key={exp.value}>
                    {exp.text}
                  </option>
                ))}
              </select>

            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="my-5 rounded-2xl bg-primary px-5 py-3 text-base font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-wait disabled:bg-accent-tint disabled:text-accent"
            >
              {isLoading ? 'Shortening...' : 'Shorten Now'}
            </button>

            {shortenedUrl ? (
              <div className="mt-5 border-t border-divider p-4" role="status">
                <p className="mb-1 text-sm font-semibold">Shortened URL</p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <a className="inline-flex min-h-11 min-w-11 items-center self-start break-all text-sm font-medium text-accent underline hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:self-center" href={shortenedUrl} target="_blank" rel="noreferrer">
                    {shortenedUrl}
                  </a>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-11 min-w-11 shrink-0 rounded-full border border-control-border bg-control px-3 py-2 text-sm font-semibold text-accent hover:bg-accent-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    {copyState}
                  </button>
                </div>
                {expiredAt ? (
                  <p className="mt-2 text-sm text-muted">
                    Expires at: <span className="font-medium text-body">{new Date(expiredAt).toLocaleString()}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

          </div>

        </form>

        {error ? <p className="mt-4 text-sm font-medium text-danger" role="alert">{error}</p> : null}


      </section>
    </main>
  )
}
