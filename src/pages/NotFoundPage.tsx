import { Link, useLocation } from 'react-router-dom'

/**
 * Catch-all route.
 *
 * The reference app silently rewrites unknown paths to `/dashboard`, which
 * makes an unimplemented link (e.g. `/users/12/edit/user`) indistinguishable
 * from a successful navigation. This page keeps the URL visible and tells the
 * user the screen is not part of this build, so broken links stay diagnosable
 * instead of masquerading as working ones.
 */
export default function NotFoundPage() {
  const { pathname } = useLocation()

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col items-center justify-center p-5">
      <div className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <h2 className="text-2xl font-semibold text-gray-900">Page not available</h2>
        <p className="mt-2 text-sm text-gray-600">
          This screen is not part of the current build.
        </p>
        <p className="mt-4 rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-gray-500 break-all">
          {pathname}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            className="rounded-lg bg-neo-black px-4 py-2 text-sm text-white"
            to="/dashboard"
          >
            Go to Dashboard
          </Link>
          <button
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700"
            type="button"
            onClick={() => window.history.back()}
          >
            Go back
          </button>
        </div>
      </div>
    </div>
  )
}
