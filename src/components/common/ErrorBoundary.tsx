import { Component, type ReactNode } from 'react';

interface Props { children: ReactNode; }
interface State { hasError: boolean; error: Error | null; }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(e: Error): State {
    return { hasError: true, error: e };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen flex items-center justify-center bg-white dark:bg-surface-900">
          <div className="text-center p-8 max-w-md">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/20 flex items-center justify-center">
              <span className="text-2xl">!</span>
            </div>
            <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100 mb-2">出现错误</h2>
            <p className="text-sm text-surface-500 dark:text-surface-400 mb-2">
              {this.state.error?.message || String(this.state.error) || '未知错误'}
            </p>
            {this.state.error?.stack && (
              <pre className="text-[10px] text-surface-400 mb-4 max-h-32 overflow-auto text-left bg-surface-100 dark:bg-surface-800 rounded-lg p-2">
                {this.state.error.stack}
              </pre>
            )}
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700"
            >
              重新加载
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
