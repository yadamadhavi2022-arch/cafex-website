import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Maison L\'Arceau ErrorBoundary]', error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="hairline-border mx-auto my-8 max-w-xl rounded-2xl border bg-white p-8 text-center shadow-sm dark:bg-surface-dark"
        >
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-terracotta/25 bg-terracotta/10 text-terracotta">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl font-semibold text-espresso dark:text-alabaster">
            {this.props.fallbackTitle ?? 'Salon View Interrupted'}
          </h2>
          <p className="mt-2 text-sm text-stone-muted dark:text-stone-light">
            {this.props.fallbackMessage ??
              'A rendering issue interrupted this section. You can restore it without losing your bag.'}
          </p>
          {this.state.errorMessage && (
            <p className="tabular-mono mt-3 rounded-lg bg-alabaster px-3 py-2 text-xs text-stone-muted dark:bg-slate-espresso dark:text-stone-light">
              {this.state.errorMessage}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-terracotta px-5 py-2.5 text-sm font-medium text-alabaster transition-colors hover:bg-terracotta-hover"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Restore View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
