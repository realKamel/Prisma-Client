import { HttpErrorResponse } from '@angular/common/http';

/** Prefers the API's problem details over the raw HTTP status. */
export function describeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const problem = error.error as {
      title?: string;
      detail?: string;
      errors?: Record<string, string[]>;
    } | null;

    return (
      problem?.detail ??
      problem?.title ??
      Object.values(problem?.errors ?? {}).flat()[0] ??
      `HTTP ${error.status}`
    );
  }

  const message = error instanceof Error ? error.message : '';
  return message || 'خطأ غير متوقع.';
}
