import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/react/collapsible'
import { type FormEvent, type Ref, useEffect, useRef, useState } from 'react'
import { parseHttpUrl } from '../../lib/config'
import { type CreateShortLinkRequest, readShortLinkResponse, validateCustomCode } from '../../lib/shortlink'

type ShortenerPageProps = {
  apiBaseUrl: string
}

type ShortLink = Awaited<ReturnType<typeof readShortLinkResponse>>
type FormError = { field: 'original' | 'custom' | 'request'; message: string }

const expiryOptions = [10, 15, 30]
const requestTimeoutMs = 15_000
const controlClassName = 'focus-inset min-h-12 w-full min-w-0 rounded-none border border-control-border bg-control px-3 py-2 text-base placeholder:text-muted focus:border-focus aria-invalid:border-danger aria-invalid:focus:border-danger'

export function ShortenerPage({ apiBaseUrl }: ShortenerPageProps) {
  const [originalUrl, setOriginalUrl] = useState('')
  const [customUrl, setCustomUrl] = useState('')
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false)
  const [selectedExpiryDays, setSelectedExpiryDays] = useState(expiryOptions[0])
  const [shortLink, setShortLink] = useState<ShortLink | null>(null)
  const [error, setError] = useState<FormError | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const originalInput = useRef<HTMLInputElement>(null)
  const customInput = useRef<HTMLInputElement>(null)
  const submitButton = useRef<HTMLButtonElement>(null)
  const resultLink = useRef<HTMLAnchorElement>(null)
  const focusBeforeRequest = useRef<Element | null>(null)
  const activeRequest = useRef<AbortController | null>(null)

  const customCode = customUrl.trim()
  const customCodeError = validateCustomCode(customCode)
  const originalError = error?.field === 'original' ? error.message : ''
  const customError = error?.field === 'custom' ? error.message : ''
  const requestError = error?.field === 'request' ? error.message : ''

  let codeSummary = 'Automatic code'
  if (customCode) codeSummary = customCodeError ? 'Custom code entered' : `/${customCode}`

  useEffect(() => {
    if (error?.field === 'original') originalInput.current?.focus()
    if (error?.field === 'custom') customInput.current?.focus()
  }, [error])

  useEffect(() => {
    if (isLoading || !focusBeforeRequest.current) return

    const previousFocus = focusBeforeRequest.current
    focusBeforeRequest.current = null
    const currentFocus = document.activeElement
    if (currentFocus !== document.body && currentFocus !== previousFocus) return

    const target = shortLink ? resultLink.current : submitButton.current
    target?.focus()
  }, [error, isLoading, shortLink])

  useEffect(() => () => {
    activeRequest.current?.abort()
    activeRequest.current = null
  }, [])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (activeRequest.current) return

    setError(null)
    setShortLink(null)

    let normalizedUrl: string
    try {
      normalizedUrl = parseHttpUrl(originalUrl)
    } catch {
      setError({ field: 'original', message: 'Enter a valid URL.' })
      return
    }

    if (customCodeError) {
      setError({ field: 'custom', message: customCodeError })
      setShowAdvancedOptions(true)
      return
    }

    if (!Number.isInteger(selectedExpiryDays) || selectedExpiryDays < 1 || selectedExpiryDays > 365) {
      setError({ field: 'request', message: 'Expiry must be between 1 and 365 days.' })
      return
    }

    const controller = new AbortController()
    activeRequest.current = controller
    const timeout = window.setTimeout(() => controller.abort(), requestTimeoutMs)
    const currentFocus = document.activeElement
    if (event.currentTarget.contains(currentFocus)) focusBeforeRequest.current = currentFocus
    setIsLoading(true)

    try {
      const request: CreateShortLinkRequest = {
        original_url: normalizedUrl,
        expiry_days: selectedExpiryDays,
        ...(customCode ? { custom_url: customCode } : {}),
      }
      const response = await fetch(`${apiBaseUrl}/shortlink`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      })
      const result = await readShortLinkResponse(response, window.location.origin)
      if (activeRequest.current === controller) setShortLink(result)
    } catch (err) {
      if (activeRequest.current !== controller) return

      let message = 'Something went wrong while shortening the URL.'
      if (controller.signal.aborted) message = 'The shortening service timed out. Try again.'
      else if (err instanceof TypeError) message = 'Could not reach the shortening service. Check your connection and try again.'
      else if (err instanceof Error) message = err.message
      setError({ field: 'request', message })
    } finally {
      window.clearTimeout(timeout)
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setIsLoading(false)
      }
    }
  }

  return (
    <main className="flex-1 px-4 pb-10 pt-10 sm:px-6 sm:pt-16">
      <section className="mx-auto w-full max-w-2xl" aria-labelledby="shortener-title">
        <header className="mb-6 sm:mb-8">
          <p className="mb-2 text-sm font-semibold tracking-wide text-accent">Iotalink</p>
          <h1 id="shortener-title" className="text-3xl leading-tight font-semibold tracking-tight text-heading sm:text-4xl">
            Shorten a link
          </h1>
        </header>

        <form className="border border-divider bg-surface p-4 sm:p-6" onSubmit={handleSubmit} noValidate>
          <fieldset disabled={isLoading} className="flex min-w-0 flex-col">
            <div className="flex flex-col">
              <label htmlFor="original-url" className="mb-2 text-sm font-medium text-heading">Link to shorten</label>
              <input
                ref={originalInput}
                id="original-url"
                name="original-url"
                type="url"
                placeholder="https://example.com"
                value={originalUrl}
                onChange={(event) => {
                  setOriginalUrl(event.target.value)
                  if (originalError) setError(null)
                }}
                required
                autoCapitalize="none"
                autoComplete="url"
                spellCheck={false}
                aria-describedby={originalError ? 'original-url-error' : undefined}
                aria-invalid={Boolean(originalError)}
                className={controlClassName}
              />
              <div className="min-h-7 py-1">
                {originalError ? (
                  <p id="original-url-error" className="text-sm font-medium text-danger" role="alert">{originalError}</p>
                ) : null}
              </div>
            </div>

            <Collapsible
              open={showAdvancedOptions}
              onOpenChange={setShowAdvancedOptions}
              className="mb-4 min-w-0 border-y border-divider"
            >
              <CollapsibleTrigger
                type="button"
                aria-labelledby="advanced-options-label"
                aria-describedby={showAdvancedOptions ? undefined : 'advanced-options-summary'}
                className="focus-inset group flex min-h-11 w-full min-w-11 items-center justify-between gap-2 px-2 text-start text-sm font-medium text-heading hover:bg-control hover:text-accent-hover disabled:cursor-wait"
              >
                <span id="advanced-options-label">Customize link</span>
                <span className="flex min-w-0 items-center gap-2">
                  {!showAdvancedOptions ? (
                    <span id="advanced-options-summary" className="truncate text-xs text-muted">{codeSummary}</span>
                  ) : null}
                  <span aria-hidden="true" className="size-2 shrink-0 rotate-45 border-r-2 border-b-2 border-accent group-aria-expanded:-rotate-135" />
                </span>
              </CollapsibleTrigger>
              <CollapsiblePanel keepMounted>
                <div className="flex flex-col gap-2 px-2 pb-4 pt-2">
                  <label htmlFor="custom-url" className="text-sm font-medium text-heading">Custom URL</label>
                  <input
                    ref={customInput}
                    id="custom-url"
                    name="custom_url"
                    type="text"
                    placeholder="e.g. MyLink"
                    value={customUrl}
                    onChange={(event) => {
                      setCustomUrl(event.target.value)
                      if (customError) setError(null)
                    }}
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-describedby={customError ? 'custom-url-help custom-url-error' : 'custom-url-help'}
                    aria-invalid={Boolean(customError)}
                    className={controlClassName}
                  />
                  <p id="custom-url-help" className="text-sm text-muted">Up to 10 letters or numbers</p>
                  {customError ? <p id="custom-url-error" className="text-sm font-medium text-danger" role="alert">{customError}</p> : null}
                </div>
              </CollapsiblePanel>
            </Collapsible>

            <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
              <div className="flex min-w-0 flex-col gap-2">
                <label htmlFor="expires" className="text-sm font-medium text-heading">Expires in</label>
                <select
                  id="expires"
                  className={controlClassName}
                  value={selectedExpiryDays}
                  onChange={(event) => setSelectedExpiryDays(Number(event.target.value))}
                >
                  {expiryOptions.map((days) => (
                    <option key={days} value={days}>{days} days</option>
                  ))}
                </select>
              </div>
              <button
                ref={submitButton}
                type="submit"
                disabled={isLoading}
                className="focus-inset min-h-12 bg-primary px-4 py-2 text-base font-semibold text-on-primary [--inset-focus-color:var(--theme-on-primary)] hover:bg-primary-hover disabled:cursor-wait disabled:bg-accent-tint disabled:text-accent"
              >
                {isLoading ? 'Shortening…' : 'Shorten link'}
              </button>
            </div>
          </fieldset>
          {requestError ? <p className="mt-3 wrap-anywhere text-sm font-medium text-danger" role="alert">{requestError}</p> : null}
        </form>

        <p className="sr-only" role="status">
          {isLoading ? 'Shortening your link.' : shortLink && 'Short link created.'}
        </p>
        {shortLink ? <ShortLinkResult {...shortLink} linkRef={resultLink} /> : null}
      </section>
    </main>
  )
}

function ShortLinkResult({ url, expiredAt, linkRef }: ShortLink & { linkRef: Ref<HTMLAnchorElement> }) {
  const [copyState, setCopyState] = useState<'idle' | 'copying' | 'copied' | 'failed'>('idle')

  const handleCopy = async () => {
    if (copyState === 'copying') return
    setCopyState('copying')

    try {
      await navigator.clipboard.writeText(url)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <section aria-labelledby="shortened-url-title" className="mt-4 border border-l-2 border-divider border-l-accent bg-surface p-4 sm:p-6">
      <h2 id="shortened-url-title" className="text-base leading-snug font-semibold text-heading">Your short link</h2>
      <div className="mt-2 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start">
        <a
          ref={linkRef}
          className="focus-inset block min-h-11 min-w-0 flex-1 wrap-anywhere border border-control-border bg-control px-3 py-2 font-mono text-sm leading-6 font-medium text-accent underline hover:text-accent-hover"
          href={url}
          target="_blank"
          rel="noreferrer"
        >
          {url}
        </a>
        <button
          type="button"
          onClick={handleCopy}
          aria-disabled={copyState === 'copying'}
          className="focus-inset min-h-11 min-w-11 shrink-0 border border-control-border bg-control px-4 py-2 text-sm font-semibold text-accent hover:bg-accent-tint aria-disabled:cursor-wait"
        >
          Copy
        </button>
      </div>
      {expiredAt ? (
        <p className="mt-2 text-sm text-muted">
          Expires at <time dateTime={expiredAt} className="font-medium text-body">{new Date(expiredAt).toLocaleString()}</time>
        </p>
      ) : null}
      <p role="status" className="mt-2 min-h-5 text-sm text-muted">
        {copyState === 'copied' ? 'Link copied.' : null}
        {copyState === 'failed' ? 'Could not copy. Open the link’s context menu and choose Copy link address.' : null}
      </p>
    </section>
  )
}
