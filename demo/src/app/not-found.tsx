import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card card-pad max-w-md text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">Page not found</h1>
        <p className="mt-2 text-sm text-slate-500">
          The page you asked for does not exist, or the record was removed.
        </p>
        <Link href="/" className="btn btn-primary mt-6" data-testid="not-found-home">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
