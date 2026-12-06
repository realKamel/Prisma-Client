import {
  ApplicationRef,
  EnvironmentInjector,
  inject,
  isDevMode,
  onIdle,
  runInInjectionContext,
  Service,
} from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import {
  catchError,
  defer,
  filter,
  from,
  Observable,
  of,
  shareReplay,
  switchMap,
  take,
  tap,
} from 'rxjs';
import { ROUTE_LOADING_DATA, RouteLoadingStrategy } from './RouteLoadingStrategy';

@Service()
export class AppPreloadingStrategy implements PreloadingStrategy {
  private readonly applicationRef = inject(ApplicationRef);
  private readonly environmentInjector = inject(EnvironmentInjector);

  private readonly idle$ = this.applicationRef.isStable.pipe(
    filter(Boolean),
    take(1),
    switchMap(() => from(runInInjectionContext(this.environmentInjector, () => onIdle()))),
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    const strategy = route.data?.[ROUTE_LOADING_DATA];

    // Metadata is optional; skip routes without it.
    if (strategy === undefined) {
      return of(null);
    }

    if (!this.isValidStrategy(strategy)) {
      if (isDevMode()) {
        console.warn(
          `Invalid loading strategy "${String(strategy)}" for route "${route.path}".`,
          'Expected: eager, preloading, or on-demand.',
        );
      }

      return of(null);
    }

    if (strategy !== 'preloading') {
      return of(null);
    }

    return this.idle$.pipe(
      switchMap(() => {
        if (isDevMode()) {
          console.log(`📦 Preloading: ${route.path}`);
        }

        return defer(load).pipe(
          tap(() => {
            if (isDevMode()) {
              console.log(`✅ Preloaded: ${route.path}`);
            }
          }),
          catchError((error) => {
            console.warn(`❌ Failed to preload: ${route.path}`, error);
            return of(null);
          }),
        );
      }),
    );
  }
  private isValidStrategy(value: unknown): value is RouteLoadingStrategy {
    return value === 'preloading' || value === 'on-demand';
  }
}
