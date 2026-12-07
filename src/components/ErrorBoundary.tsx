import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F5F0] dark:bg-[#111316] p-6 text-zinc-950 dark:text-zinc-50">
          <div className="w-full max-w-md rounded-2xl border border-[#DDD9CE] dark:border-[#2B303A] bg-white dark:bg-[#181B20] p-6 shadow-sm">
            <h1 className="font-display text-xl font-bold">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
              We hit an unexpected issue while syncing your session. Reload the
              page to continue playing.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full rounded-xl bg-zinc-900 dark:bg-zinc-100 py-2.5 text-sm font-semibold text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
