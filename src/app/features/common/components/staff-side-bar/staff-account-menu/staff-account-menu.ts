import { Component, inject, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideGlobe, lucideLogOut, lucideMoon, lucideShieldCheck, lucideSun, lucideUser } from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../../../../core/services/auth/auth';
import { LanguageService } from '../../../../../core/services/language/language';
import { ThemeService } from '../../../../../core/services/theme/theme';
import { StaffNavService } from '../utils/staff-nav.service';

/**
 * The account card: profile, security, appearance, language and a labelled logout pill.
 * One component, mounted in a floating popover on the rail and inline in the phone menu.
 */
@Component({
  selector: 'app-staff-account-menu',
  imports: [NgIcon, RouterLink, TranslatePipe],
  templateUrl: './staff-account-menu.html',
  viewProviders: [provideIcons({ lucideGlobe, lucideLogOut, lucideMoon, lucideShieldCheck, lucideSun, lucideUser })],
})
export class StaffAccountMenu {
  protected readonly nav = inject(StaffNavService);
  protected readonly theme = inject(ThemeService);
  protected readonly lang = inject(LanguageService);
  protected readonly auth = inject(AuthService);

  /** Raised when a link inside the card was followed, so the host can close itself. */
  readonly navigated = output<void>();

  protected readonly rowClass =
    'text-ink-subtle hover:bg-primary/10 hover:text-ink flex h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold no-underline transition-colors';

  /** Fixed size on purpose: the switches never stretch with the row. */
  protected segBtn(active: boolean): string {
    const base = 'inline-flex h-8 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 text-xs font-bold transition-colors';
    return active ? `${base} bg-primary text-white shadow-[0_2px_8px_var(--color-primary-glow)]` : `${base} text-muted hover:text-ink bg-transparent`;
  }

  protected setTheme(next: 'light' | 'dark'): void {
    if (this.theme.theme() !== next) this.theme.toggle();
  }

  protected setLang(next: 'ar' | 'en'): void {
    if (this.lang.lang() !== next) this.lang.toggle();
  }
}