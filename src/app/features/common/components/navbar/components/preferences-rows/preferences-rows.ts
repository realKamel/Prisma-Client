import { Component, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideGlobe, lucideMoon, lucideSun, lucideSunMoon } from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { SegmentedSwitchComponent, SwitchOption } from '../../../../../../shared/components/segmented-switch/segmented-switch';
import { ThemeService } from '../../../../../../core/services/theme/theme';
import { LanguageSwitchComponent } from '../language-switch/language-switch';

type Theme = 'light' | 'dark';

/**
 * Appearance + language as two settings rows. Shared by the account card
 * (students) and the guest phone menu, so both look and behave identically.
 */
@Component({
  selector: 'app-preferences-rows',
  imports: [NgIcon, TranslatePipe, SegmentedSwitchComponent, LanguageSwitchComponent],
  viewProviders: [provideIcons({ lucideGlobe, lucideMoon, lucideSun, lucideSunMoon })],
  templateUrl: './preferences-rows.html'
})
export class PreferencesRowsComponent {
  private readonly theme = inject(ThemeService);

  protected readonly themeOptions: SwitchOption<Theme>[] = [
    { value: 'light', icon: 'lucideSun', ariaLabel: 'NAVBAR.THEME_LIGHT' },
    { value: 'dark', icon: 'lucideMoon', ariaLabel: 'NAVBAR.THEME_DARK' },
  ];

  protected currentTheme(): Theme {
    return this.theme.theme() === 'light' ? 'light' : 'dark';
  }

  protected setTheme(next: Theme): void {
    // ThemeService only exposes toggle(); only flip when the target differs.
    if (next !== this.currentTheme()) this.theme.toggle();
  }
}