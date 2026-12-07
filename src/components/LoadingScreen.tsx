import React from 'react';
import { AlertCircle, ArrowRight, RefreshCw } from 'lucide-react';
import { MarkGlyph } from './MarkGlyph';

interface LoadingScreenProps {
  statusMessage?: string;
  errorMessage?: string | null;
  onRetry?: () => void;
  onContinueAnyway?: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  statusMessage = 'Loading player profile and XO Saga game data...',
  errorMessage = null,
  onRetry,
  onContinueAnyway,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading XO Saga"
      className="min-h-screen flex flex-col items-center justify-center bg-[#0B0D11] text-[#F4F6FA] px-6"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#232936] bg-[#131720] p-7 text-center shadow-lg">
        <div className="mx-auto inline-flex items-center justify-center gap-3 rounded-xl border border-[#283042] bg-[#181D29] px-5 py-3.5">
          <span className="text-[#FF4D5A]">
            <MarkGlyph mark="X" className="w-7 h-7" strokeWidth={12} animate />
          </span>
          <span aria-hidden="true" className="h-6 w-px bg-[#2A3244]" />
          <span className="text-[#38BDF8]">
            <MarkGlyph mark="O" className="w-7 h-7" strokeWidth={12} animate />
          </span>
        </div>

        <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-white">
          XO Saga
        </h1>

        {!errorMessage ? (
          <>
            <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
              {statusMessage}
            </p>
            <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[#222836]">
              <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#FF4D5A] to-[#38BDF8] animate-pulse" />
            </div>
          </>
        ) : (
          <div role="alert" className="mt-4 space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-left text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-white">Could not load account data</p>
                <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#30394D] bg-[#202736] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#273042] min-h-[42px]"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
              {onContinueAnyway && (
                <button
                  type="button"
                  onClick={onContinueAnyway}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-zinc-100 min-h-[42px]"
                >
                  <span>Continue to Hub</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
