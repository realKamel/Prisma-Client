import { DOCUMENT } from '@angular/common';
import { ApplicationRef, Component, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown, lucideChevronRight, lucideMenu, lucideX } from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { TourStepDirective } from '../../../../../shared/directives/tour-step/tour-step.directive';
import { NavItem } from '../../../../../shared/models/navigation.model';
import { NotificationBellComponent } from '../../../../notification/components/notification-bell/notification-bell';
import { StaffAccountMenu } from '../staff-account-menu/staff-account-menu';
import { StaffBrand } from '../staff-brand/staff-brand';
import { STAFF_NAV_ICONS } from '../utils/staff-nav.config';
import { StaffNavService } from '../utils/staff-nav.service';

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Phone navigation: a slim top bar whose panel opens downward. Sections are tiles; a group
 * tile morphs in place into a card listing its sub-pages (view transition where supported).
 * The account card replaces the tiles, the same way the student navbar does it.
 */
@Component({
  selector: 'app-staff-phone-nav',
  imports: [RouterLink, NgIcon, TranslatePipe, TourStepDirective, NotificationBellComponent, StaffAccountMenu, StaffBrand],
  templateUrl: './staff-phone-nav.html',
  styleUrl: '../utils/staff-nav.css',
  viewProviders: [provideIcons({ ...STAFF_NAV_ICONS, lucideChevronDown, lucideChevronRight, lucideMenu, lucideX })],
  host: { '(document:keydown.escape)': 'close()' },
})
export class StaffPhoneNav {
  protected readonly nav = inject(StaffNavService);
  private readonly appRef = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT) as ViewTransitionDocument;

  protected readonly menuOpen = signal(false);
  protected readonly accountView = signal(false);
  protected readonly openGroup = signal<string | null>(null);

  protected readonly tileClass =
    'group/tile relative flex min-h-24 w-full cursor-pointer flex-col items-start gap-3 rounded-2xl border border-transparent bg-surface-subtle p-3.5 text-start text-sm font-bold text-ink no-underline data-current:border-primary data-current:bg-primary/10 data-current:shadow-[0_0_20px_color-mix(in_oklab,var(--color-primary)_14%,transparent)]';
  protected readonly iconChipClass =
    'flex size-9.5 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary group-data-[current]/tile:bg-primary group-data-[current]/tile:text-white group-data-[current]/tile:shadow-[0_4px_14px_var(--color-primary-glow)]';

  constructor() {
    // Any navigation closes the menu.
    effect(() => {
      this.nav.url();
      untracked(() => this.close());
    });
  }

  protected toggleMenu(): void {
    if (this.menuOpen()) return this.close();
    this.openGroup.set(null);
    this.accountView.set(false);
    this.menuOpen.set(true);
  }

  protected close(): void {
    this.menuOpen.set(false);
    this.accountView.set(false);
  }

  protected toggleGroup(item: NavItem): void {
    const apply = () => this.openGroup.update((current) => (current === item.id ? null : item.id));
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (this.document.startViewTransition && !reduceMotion) {
      // Every tile carries a view-transition-name, so the browser morphs tile -> card.
      this.document.startViewTransition(() => {
        apply();
        this.appRef.tick();
      });
    } else {
      apply();
    }
  }
}