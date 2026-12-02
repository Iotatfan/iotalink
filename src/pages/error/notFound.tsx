import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <main className="flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <section className="mx-auto w-full max-w-xl border border-divider bg-surface p-6 sm:p-8">
        <p className="mb-3 text-sm font-semibold text-accent">404</p>
        <h1 className="text-2xl font-semibold tracking-tight text-heading">Link not found</h1>
        <p className="mt-2 text-sm text-muted">The short link you're looking for doesn't exist or has expired.</p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-11 items-center bg-primary px-4 py-2 text-base font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Create a new link
        </Link>
      </section>
    </main>
  )
}
