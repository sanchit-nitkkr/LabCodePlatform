import Link from "next/link"

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-8 py-16 text-center">
      <div className="eyebrow">404</div>
      <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.025em]">Page not found</h1>
      <p className="mt-2 text-[13.5px] text-muted">That page doesn&apos;t exist, or the record was removed.</p>
      <Link className="mt-6 inline-flex h-8 items-center rounded-lg bg-brand px-3 text-[13px] font-medium text-white hover:brightness-110" href="/">Back to overview</Link>
    </main>
  )
}
