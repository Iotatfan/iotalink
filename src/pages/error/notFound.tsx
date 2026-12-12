import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <main className="flex-1 px-4 pb-10 pt-10 sm:px-6 sm:pt-16">
      <div className="mx-auto w-full max-w-2xl">
        <header className="mb-6 sm:mb-8">
          <p className="mb-2 text-sm font-semibold tracking-wide text-accent">Iotalink</p>
          <h1 id="not-found-title" className="text-3xl leading-tight font-semibold tracking-tight text-heading sm:text-4xl">
            Link not found
          </h1>
        </header>

        <section aria-labelledby="not-found-title" className="border border-divider bg-surface p-4 sm:p-6">
          <p className="text-sm text-muted">
            Check the address for typos. If the link has expired, ask the sender for a new one.
          </p>
          <Link
            to="/"
            className="focus-inset mt-4 inline-flex min-h-11 w-full min-w-11 items-center justify-center bg-primary px-4 py-2 text-base font-semibold text-on-primary [--inset-focus-color:var(--theme-on-primary)] hover:bg-primary-hover sm:w-auto"
          >
            Shorten a link
          </Link>
        </section>
      </div>
    </main>
  )
}
