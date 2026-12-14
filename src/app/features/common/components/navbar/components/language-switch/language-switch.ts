import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../../../../core/services/language/language';
import { SegmentedSwitchComponent, SwitchOption } from '../../../../../../shared/components/segmented-switch/segmented-switch';

type Lang = 'ar' | 'en';

/**
 * `segmented` is the full ع | EN switch (desktop bar, menus). `circle` is a
 * 40px button matching the theme toggle, used when the bar is tight (tablet).
 */
@Component({
  selector: 'app-language-switch',
  imports: [SegmentedSwitchComponent, TranslatePipe],
  templateUrl: './language-switch.html',
})
export class LanguageSwitchComponent {
  private readonly languageService = inject(LanguageService);

  public readonly variant = input<'segmented' | 'circle'>('segmented');

  protected readonly current = computed<Lang>(() =>
    this.languageService.lang() === 'ar' ? 'ar' : 'en',
  );
  protected readonly next = computed<Lang>(() => (this.current() === 'ar' ? 'en' : 'ar'));

  protected readonly options: SwitchOption<Lang>[] = [
    { value: 'ar', label: 'ع', ariaLabel: 'NAVBAR.LANG_AR' },
    { value: 'en', label: 'EN', ariaLabel: 'NAVBAR.LANG_EN' },
  ];

  protected set(lang: Lang): void {
    if (lang !== this.current()) this.languageService.toggle();
  }
}