import { Dir } from '@angular/cdk/bidi';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { LanguageService } from '../../core/services/language/language';
import { StaffSideBarComponent } from '../../features/common/components/staff-side-bar/staff-side-bar';
import { NotificationStore } from '../../features/notification/notification-store/notification.store';
import { BELOW_MD_QUERY } from '../../shared/breakpoints';
import { StaffPhoneNav } from '../../features/common/components/staff-side-bar/staff-phone-nav/staff-phone-nav';
import { RailMode } from '../../features/common/components/staff-side-bar/utils/staff-nav.model';

const LARGE_QUERY = '(min-width: 64rem)';
const RAIL_STORAGE_KEY = 'wasla.staff-rail-expanded';

function readStoredExpanded(): boolean {
  try {
    return localStorage.getItem(RAIL_STORAGE_KEY) !== 'false';
  } catch {
    return true; // SSR or blocked storage: start expanded
  }
}

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, StaffSideBarComponent, StaffPhoneNav, Dir],
  templateUrl: './dashboard-layout.html',
  styleUrl: './dashboard-layout.css',
  host: { '[attr.data-route]': '"dashboard"' },
})
// eslint-disable-next-line @angular-eslint/component-class-suffix
export class DashboardLayout {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly langService = inject(LanguageService);

  /** For the layout's logical inset utilities and the CDK overlays inside the sidebar. */
  protected readonly direction = computed(() => (this.langService.lang() === 'ar' ? 'rtl' : 'ltr'));

  private readonly matches = toSignal(
    this.breakpointObserver.observe([BELOW_MD_QUERY, LARGE_QUERY]).pipe(map((state) => state.breakpoints)),
    {
      initialValue: {
        [BELOW_MD_QUERY]: this.breakpointObserver.isMatched(BELOW_MD_QUERY),
        [LARGE_QUERY]: this.breakpointObserver.isMatched(LARGE_QUERY),
      },
    },
  );
  private readonly isPhone = computed(() => this.matches()[BELOW_MD_QUERY]);
  protected readonly isLarge = computed(() => this.matches()[LARGE_QUERY]);

  /** The user's choice on `lg` and up. Saved, so the rail comes back the way it was left. */
  protected readonly expanded = signal(readStoredExpanded());

  /**
   * The one place that decides what the navigation looks like. Everything below reads this
   * instead of repeating md/lg breakpoints: phone, the permanent icon strip on tablets, or
   * the full rail (collapsible) on large screens.
   */
  protected readonly mode = computed<RailMode>(() => {
    if (this.isPhone()) return 'phone';
    return this.isLarge() && this.expanded() ? 'full' : 'icons';
  });

  protected readonly railWidthClass = computed(() => (this.mode() === 'full' ? 'w-60' : 'w-16'));
  protected readonly contentClass = computed(() => {
    switch (this.mode()) {
      case 'full':
        return 'ps-60';
      case 'icons':
        return 'ps-16';
      default:
        return 'pt-14';
    }
  });

  constructor() {
    // The staff shell bootstraps the notification store so hub deliveries and toasts work here too.
    inject(NotificationStore);

    effect(() => {
      const value = this.expanded();
      try {
        localStorage.setItem(RAIL_STORAGE_KEY, String(value));
      } catch {
        /* storage unavailable: the rail simply won't be remembered */
      }
    });
  }
}