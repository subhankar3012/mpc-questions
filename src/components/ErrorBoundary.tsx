import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertCircle, RotateCcw, Home } from "lucide-react";
import { normalizeError, type NormalizedError } from "@/lib/errorHandler";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  normalizedError: NormalizedError | null;
  rawError?: Error;
}

/**
 * React Error Boundary
 * Catches unhandled render-time exceptions anywhere in the component tree.
 * Guarantees that users NEVER see a white screen, stack trace, or raw technical error.
 */
export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    normalizedError: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    const normalized = normalizeError(error, "general");
    return {
      hasError: true,
      normalizedError: normalized,
      rawError: error,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Technical diagnostics are logged safely through errorHandler without exposing to UI
    if (typeof console !== "undefined") {
      console.error("[ErrorBoundary caught exception]:", error, errorInfo?.componentStack);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, normalizedError: null });
    // Soft reload to reset component tree state
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const err = this.state.normalizedError;
      const title = "Something went wrong";
      const message = "We couldn't display this page correctly. Please try again.";
      const referenceId = err?.referenceId || "MPC-ERR-GEN01";

      return (
        <div className="flex min-h-[65vh] items-center justify-center p-6 bg-[#F7F7F4]">
          <div className="w-full max-w-md rounded-[12px] border border-[#D9DEE5] bg-white p-7 sm:p-8 text-center">
            <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-[10px] border border-rose-200 bg-rose-50 text-rose-600">
              <AlertCircle className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </div>

            <h2 className="text-lg font-semibold tracking-tight text-[#081C2C]">{title}</h2>
            <p className="mt-2 text-xs text-[#64748B] leading-relaxed">
              {message}
            </p>

            <div className="mt-4 rounded-[8px] bg-[#F7F7F4] py-2 px-3 border border-[#D9DEE5]">
              <span className="font-mono text-[11px] text-[#64748B]">
                Reference: <span className="font-semibold text-[#081C2C]">{referenceId}</span>
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] bg-[#081C2C] px-4 py-2 text-xs font-medium text-white hover:bg-[#2563EB] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Reload page</span>
              </button>

              <a
                href="/"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-medium text-[#081C2C] hover:bg-[#F7F7F4] transition-colors cursor-pointer"
              >
                <Home className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.5} />
                <span>Go to Home</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
