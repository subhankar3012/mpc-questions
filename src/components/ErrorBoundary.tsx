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
          <div className="w-full max-w-md rounded-2xl border border-[#D9DEE5] bg-white p-7 sm:p-8 shadow-paper text-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>

            <h2 className="text-lg font-bold tracking-tight text-[#081C2C]">{title}</h2>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              {message}
            </p>

            <div className="mt-4 rounded-lg bg-[#F8FAFC] py-2 px-3 border border-[#E2E8F0]">
              <span className="font-mono text-[11px] text-[#64748B]">
                Reference: <span className="font-semibold text-[#1E293B]">{referenceId}</span>
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </button>

              <a
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
              >
                <Home className="h-3.5 w-3.5 text-[#667085]" />
                <span>Go Home</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
