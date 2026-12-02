import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <main className="flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <section className="mx-auto flex w-full max-w-xl flex-col items-center rounded-3xl border border-divider bg-surface p-8 text-center shadow-panel sm:p-10">
        <div className="mb-6 text-6xl font-bold text-accent">404</div>
        <h1 className="text-2xl font-semibold tracking-tight text-heading">Link not found</h1>
        <p className="mt-2 text-sm text-muted">The short link you're looking for doesn't exist or has expired.</p>
        <Link
          to="/"
          className="mt-6 rounded-full bg-primary px-6 py-3 text-base font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Create a new link
        </Link>
      </section>
    </main>
  )
}
