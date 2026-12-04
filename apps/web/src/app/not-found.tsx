import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="bento-card-xl max-w-md p-8 text-center">
        <div className="font-metric text-xs font-bold uppercase tracking-wider text-text-secondary">
          404 · Page Not Found
        </div>
        <h1 className="mt-2 font-display text-2xl font-semibold text-text-primary">
          This page doesn&apos;t exist
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Return to your UEF Intelligent Course Planner dashboard.
        </p>
        <div className="mt-6">
          <Link href="/" className="btn-primary">
            Back to Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
