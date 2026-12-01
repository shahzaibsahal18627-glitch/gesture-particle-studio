import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error.message || 'An unexpected rendering error occurred.',
    };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('Studio ErrorBoundary caught error:', error, info);
    }
  }

  private readonly handleRecover = (): void => {
    this.setState({ hasError: false, errorMessage: null });
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="gps-error-boundary" role="alert">
        <div className="gps-error-card">
          <div className="gps-welcome-badge">
            <AlertTriangle size={14} />
            <span>Studio Recovery</span>
          </div>
          <h2>Something went wrong in the visualization workspace</h2>
          <p>
            {this.state.errorMessage ??
              'An unexpected error interrupted rendering. You can safely reset the view without losing saved presets.'}
          </p>
          <div className="gps-welcome-actions">
            <button
              type="button"
              className="gps-btn-primary"
              onClick={this.handleRecover}
            >
              <RotateCcw size={15} />
              <span>Recover Studio</span>
            </button>
            <button
              type="button"
              className="gps-btn-secondary"
              onClick={() => window.location.reload()}
            >
              <span>Reload Page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
