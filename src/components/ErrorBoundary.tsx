import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Wrench } from 'lucide-react';

interface Props {
  children: ReactNode;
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
    console.error('Uncaught application error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0C0E] text-[#F4F5F7] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#14161A] border border-[#262B34] rounded-xl p-6 shadow-2xl text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-[#F5A623]/10 border border-[#F5A623]/30 flex items-center justify-center text-[#F5A623]">
              <Wrench className="w-7 h-7" />
            </div>

            <div className="flex items-center justify-center gap-2 mb-2 text-[#F5A623]">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-xs uppercase tracking-wider font-mono-tech font-semibold">
                Mechamo Service Portal Notice
              </span>
            </div>

            <h2 className="text-lg font-bold text-white mb-2 font-display uppercase tracking-wide">
              Quick Diagnostic Refresh Needed
            </h2>
            <p className="text-sm text-[#A1A7B3] mb-6 leading-relaxed">
              The portal encountered a transient synchronization pause while loading vehicle or telematics data. Tap below to reload.
            </p>

            <button
              onClick={this.handleReset}
              className="w-full py-3 px-4 bg-[#F5A623] hover:bg-[#FF8A1A] active:scale-[0.98] text-black font-bold uppercase tracking-wider text-xs rounded-lg flex items-center justify-center gap-2 transition shadow-lg shadow-[#F5A623]/20"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Mechamo App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
