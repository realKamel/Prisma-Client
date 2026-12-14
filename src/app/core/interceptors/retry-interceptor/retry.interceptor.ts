import { HttpInterceptorFn } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';

export const retryInterceptor: HttpInterceptorFn = (req, next) => {
  // PUT is idempotent by HTTP semantics, but only if backend implements it correctly
  const RETRYABLE_METHODS = ['GET', 'HEAD', 'OPTIONS', 'PUT'];
  const MAX_RETRY_DELAY = 8000;

  if (!RETRYABLE_METHODS.includes(req.method)) {
    return next(req);
  }

  return next(req).pipe(
    retry({
      count: 3, // 3 retries after the initial request.
      delay: (error, retryCount) => {
        const isRetryable =
          error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500;

        if (!isRetryable) {
          return throwError(() => error);
        }

        // Respect Retry-After for HTTP 429.
        if (error.status === 429) {
          const retryAfter = error.headers.get('Retry-After');

          if (retryAfter) {
            const seconds = Number(retryAfter);

            const delay = Number.isFinite(seconds)
              ? seconds * 1000
              : Math.max(0, new Date(retryAfter).getTime() - Date.now());

            if (Number.isFinite(delay)) {
              return timer(delay);
            }
          }
        }

        // Exponential backoff: 1s, 2s, 4s.
        const delay = Math.min(1000 * 2 ** (retryCount - 1), MAX_RETRY_DELAY);

        return timer(delay);
      },
    }),
  );
};
