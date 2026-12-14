import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlay } from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, map } from 'rxjs';
import { ContinueLearningStore } from './continue-learning.store';

const HIDDEN_ON = ['/my-dashboard', '/lessons'];
/**
 * Quick way back into the last lesson. Shows as a progress ring; the label
 * collapses away below 1320px of navbar width. It lives in the right-hand
 * column of the bar, so it appearing never moves the centred nav links.
 */
@Component({
  selector: 'app-continue-chip',
  imports: [RouterLink, NgIcon, TranslatePipe],
  viewProviders: [provideIcons({ lucidePlay })],
  templateUrl: './continue-chip.html',
})
export class ContinueChipComponent {
  private readonly router = inject(Router);

  protected readonly target = inject(ContinueLearningStore).target;

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly hidden = computed(() => HIDDEN_ON.some((p) => this.url().startsWith(p)));
}