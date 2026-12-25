import React from 'react';
import { AppBackground } from './AppBackground';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع أثناء تشغيل التطبيق.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Runtime error caught by ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="relative flex min-h-dvh flex-col items-center justify-center bg-[#080809] px-5 text-center text-[#f5f5f4]"
        >
          <AppBackground intensity="hero" />
          <div className="relative z-10 flex w-full max-w-md flex-col items-center rounded-2xl border border-white/[0.1] bg-[#0d0d11]/84 p-6 backdrop-blur-xl shadow-2xl">
            <p dir="ltr" className="font-display text-2xl font-light tracking-[0.2em]">
              My <span className="font-medium text-red-600">Day</span>
            </p>
            <h1 className="mt-5 text-lg font-semibold text-white">تعذر تحميل الواجهة</h1>
            <p className="mt-2 w-full rounded-lg border border-red-900/60 bg-[#1a0b0d]/90 px-4 py-3 font-mono text-xs text-red-200 break-words" dir="ltr">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-[44px] rounded-lg bg-red-600 px-5 text-sm font-medium text-white hover:bg-red-700"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
