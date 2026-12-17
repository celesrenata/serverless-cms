import { Link } from 'react-router-dom';
import { PageMeta } from '../components/PageMeta';

export const NotFound = () => {
  return (
    <>
      <PageMeta title="Page Not Found" />
      <div className="bg-white min-h-screen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">
            404
          </p>
          <h1 className="mt-2 text-4xl font-bold text-gray-900 sm:text-5xl">
            Page not found
          </h1>
          <p className="mt-4 text-lg text-gray-600">
            Sorry, we couldn&apos;t find the page you&apos;re looking for. It may
            have been moved or no longer exists.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/"
              className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white transition hover:bg-blue-700"
            >
              Go home
            </Link>
            <Link
              to="/blog"
              className="rounded-lg border border-gray-300 px-5 py-2.5 font-medium text-gray-700 transition hover:bg-gray-50"
            >
              Browse the blog
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};