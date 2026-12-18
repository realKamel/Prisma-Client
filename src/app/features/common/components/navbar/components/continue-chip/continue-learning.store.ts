import { inject, Injectable, linkedSignal } from '@angular/core';
import { AuthStoreService } from '../../../../../../core/services/auth/auth-store.service';

export interface ContinueTarget {
  /** Lesson title, shown as the tooltip and in the accessible name. */
  title: string;
  /** Router commands, e.g. ['/lessons', 42]. */
  route: unknown[];
  /** 0-100. */
  progress: number;
}

@Injectable({ providedIn: 'root' })
export class ContinueLearningStore {
  private readonly auth = inject(AuthStoreService);

  public readonly target = linkedSignal<boolean, ContinueTarget | null>({
    source: () => this.auth.isLoggedIn(),
    computation: () => null,
  });
}