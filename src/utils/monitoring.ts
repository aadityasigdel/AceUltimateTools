export interface ClientError {
  message: string;
  source: 'window-error' | 'unhandled-rejection';
  stack?: string;
}

type ErrorReporter = (error: ClientError) => void;

let reporter: ErrorReporter | undefined;

export function configureErrorReporter(nextReporter: ErrorReporter | undefined): void {
  reporter = nextReporter;
}

export function reportClientError(error: ClientError): void {
  reporter?.(error);
}

export function installGlobalErrorReporting(): () => void {
  if (typeof window === 'undefined') return () => undefined;

  const onError = (event: ErrorEvent) => {
    reportClientError({
      message: event.message || 'Unhandled browser error',
      source: 'window-error',
      stack: event.error instanceof Error ? event.error.stack : undefined,
    });
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
    reportClientError({
      message: reason.message,
      source: 'unhandled-rejection',
      stack: reason.stack,
    });
  };
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
