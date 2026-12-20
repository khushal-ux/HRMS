import { Component, Suspense, type ReactNode } from 'react';

interface BoundaryProps {
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class AttendanceErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section role="alert" className="rounded-xl border border-rose-200 bg-white p-6 text-center">
          <h2 className="text-sm font-semibold text-slate-900">This attendance section could not be loaded.</h2>
          <button type="button" onClick={() => this.setState({ hasError: false })} className="mt-3 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
            Retry
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}

export function AttendancePageBoundary({ children }: BoundaryProps) {
  return (
    <AttendanceErrorBoundary>
      <Suspense fallback={<div role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">Loading attendance…</div>}>
        {children}
      </Suspense>
    </AttendanceErrorBoundary>
  );
}