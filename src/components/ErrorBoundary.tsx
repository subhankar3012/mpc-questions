import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertCircle, RotateCcw, Home } from "lucide-react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.hash = "#/";
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-[60vh] items-center justify-center p-6 bg-paper">
          <div className="w-full max-w-md rounded-md border border-line bg-white p-6 shadow-xs text-center">
            <div className="mx-auto mb-3.5 grid h-10 w-10 place-items-center rounded bg-danger-soft text-danger">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-ink">An unexpected error occurred</h2>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              We encountered a display issue. Try refreshing or return to the home page.
            </p>

            {this.state.error && (
              <pre className="mt-3.5 max-h-28 overflow-auto rounded bg-[#f4f4f5] p-2.5 text-left text-[11px] font-mono text-ink-soft border border-line">
                {this.state.error.message}
              </pre>
            )}

            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded-md bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-dark transition-colors shadow-2xs"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reload Page
              </button>
              <a
                href="#/"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-black/5 transition-colors"
              >
                <Home className="h-3.5 w-3.5" /> Back Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
