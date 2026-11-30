import { Component, type ErrorInfo, type ReactNode } from 'react';

type State = { error: Error | null };

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Log locally only; no user content is sent anywhere.
    console.error('FlowSpace crashed', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas p-6">
        <div role="alert" className="max-w-md rounded-[28px] bg-surface p-8 text-center">
          <h1 className="text-2xl font-medium tracking-tight">Something went wrong</h1>
          <p className="mt-2 text-subtle">
            An unexpected error stopped this page. Your data is safe — reloading usually fixes it.
          </p>
          <button
            className="mt-6 rounded-full bg-ink px-6 py-3 font-medium text-white"
            onClick={() => window.location.reload()}
          >
            Reload FlowSpace
          </button>
        </div>
      </div>
    );
  }
}
