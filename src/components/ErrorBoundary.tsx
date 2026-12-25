import React from 'react';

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
          className="flex min-h-dvh flex-col items-center justify-center bg-[#080809] px-6 text-center text-[#f5f5f4]"
        >
          <p dir="ltr" className="font-display text-2xl font-light tracking-[0.2em]">
            My <span className="font-medium text-red-600">Day</span>
          </p>
          <h1 className="mt-6 text-lg font-semibold text-white">تعذر تحميل الواجهة</h1>
          <p className="mt-2 max-w-md rounded-lg border border-red-900/60 bg-[#1a0b0d] px-4 py-3 font-mono text-xs text-red-200" dir="ltr">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-[42px] rounded-lg bg-red-600 px-5 text-sm font-medium text-white hover:bg-red-700"
          >
            إعادة تحميل الصفحة
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
