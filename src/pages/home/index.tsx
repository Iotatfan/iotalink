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
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50 to-slate-100 px-4 py-10 text-slate-800 sm:px-6 lg:px-8">
      <section className="mx-auto flex w-full max-w-4xl flex-col p-8 backdrop-blur sm:p-10" aria-labelledby="shortener-title">
        <div className="mb-8 text-center">
          <p className="mb-3 inline-flex rounded-full bg-indigo-100 px-3 py-1 text-sm font-semibold text-indigo-700">
            URL Shortener
          </p>
          <h1 id="shortener-title" className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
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
            className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-base bg-white/90 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          />
          <div className="mx-auto mt-8 flex w-full max-w-2xl flex-col rounded-3xl border border-slate-200 bg-white/90 p-8 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.25)] backdrop-blur sm:p-10">
            <button
              type="button"
              className="mb-4 self-start py-1 text-base font-medium text-indigo-600 hover:text-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
              aria-expanded={showAdvancedOptions}
              aria-controls="custom-url-options"
              onClick={() => setShowAdvancedOptions((visible) => !visible)}
            >
              Advanced Options
            </button>
            <div id="custom-url-options" hidden={!showAdvancedOptions}>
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
                className="w-full rounded-2xl border border-slate-300 bg-white/90 px-4 py-3 text-base shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
              />
              <p id="custom-url-help" className="mb-3 mt-2 text-sm text-slate-500">Up to 10 letters or numbers</p>
              {customError ? <p id="custom-url-error" className="mb-3 text-sm font-medium text-red-600" role="alert">{customError}</p> : null}
            </div>
            <div className='flex flex-col'>
              <label htmlFor="expires" className='mb-3 inline-flex py-1 text-base font-semibold'>
                Expires in
              </label>

              <select id="expires"
                className='w-full border border-slate-300 rounded-2xl px-4 py-3 text-base'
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
              className="rounded-2xl my-5 bg-indigo-600 px-5 py-3 text-base font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-80"
            >
              {isLoading ? 'Shortening...' : 'Shorten Now'}
            </button>

            {shortenedUrl ? (
              <div className="mt-5 border-t border-gray-400 bg-white/90 p-4" role="status">
                <p className="mb-1 text-sm font-semibold text-slate-700">Shortened URL</p>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <a className="break-all text-sm font-medium text-indigo-700 underline" href={shortenedUrl} target="_blank" rel="noreferrer">
                    {shortenedUrl}
                  </a>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="rounded-full border border-indigo-200 bg-white px-3 py-2 text-sm font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100"
                  >
                    {copyState}
                  </button>
                </div>
                {expiredAt ? (
                  <p className="mt-2 text-sm text-slate-600">
                    Expires at: <span className="font-medium text-slate-700">{new Date(expiredAt).toLocaleString()}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

          </div>

        </form>

        {error ? <p className="mt-4 text-sm font-medium text-red-600" role="alert">{error}</p> : null}


      </section>
    </main>
  )
}
