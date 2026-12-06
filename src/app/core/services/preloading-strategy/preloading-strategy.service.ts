import {
  ApplicationRef,
  EnvironmentInjector,
  inject,
  Injectable,
  isDevMode,
  onIdle,
  runInInjectionContext,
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
import { ROUTE_PRELOADING_STRATEGY } from './RouteLoadingStrategy';

@Injectable({ providedIn: 'root' })
export class AppPreloadingStrategy implements PreloadingStrategy {
  private readonly applicationRef = inject(ApplicationRef);
  private readonly environmentInjector = inject(EnvironmentInjector);

  private readonly isDevelopment = isDevMode();

  private readonly idle$ = this.applicationRef.isStable.pipe(
    filter(Boolean),
    take(1),
    switchMap(() => from(runInInjectionContext(this.environmentInjector, () => onIdle()))),
    shareReplay({ bufferSize: 1, refCount: false }),
  );

  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    const strategy = route.data?.[ROUTE_PRELOADING_STRATEGY];

    if (strategy === undefined || strategy === false) {
      return of(null);
    }

    if (strategy !== true) {
      if (this.isDevelopment) {
        console.warn(
          `[Route Preloader] Invalid configuration for "${route.path}".`,
          'Expected true (preload) or false (on-demand).',
        );
      }

      return of(null);
    }

    return this.idle$.pipe(
      switchMap(() => {
        this.log(`Preloading "${route.path}"`);

        return defer(load).pipe(
          tap(() => this.log(`Preloaded "${route.path}"`)),
          catchError((error) => {
            console.error(`[Route Preloader] Failed to preload "${route.path}".`, error);

            return of(null);
          }),
        );
      }),
    );
  }

  private log(message: string): void {
    if (this.isDevelopment) {
      console.debug(`[Route Preloader] ${message}`);
    }
  }
}
