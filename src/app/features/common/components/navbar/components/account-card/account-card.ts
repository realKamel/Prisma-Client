import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, model, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown, lucideCreditCard, lucideLogOut, lucideUser } from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthStoreService } from '../../../../../../core/services/auth/auth-store.service';
import { CollapseDirective } from '../../../../../../shared/directives/collapse/collapse.directive';
import { PreferencesRowsComponent } from '../preferences-rows/preferences-rows';

/**
 * The one account menu. Hosted in a CDK popover on tablet/desktop and inside the
 * expanding navbar on phones; only one instance is ever mounted.
 *
 * - `collapsible=false`: identity + body always visible (popover).
 * - `collapsible=true`: identity row toggles the body (phone). Logout is always
 *   visible, on its own row under a divider so it is never next to the toggle.
 */
@Component({
  selector: 'app-account-card',
  imports: [
    NgIcon,
    NgTemplateOutlet,
    RouterLink,
    TranslatePipe,
    CollapseDirective,
    PreferencesRowsComponent,
  ],
  viewProviders: [provideIcons({ lucideChevronDown, lucideCreditCard, lucideLogOut, lucideUser })],
  templateUrl: './account-card.html',
})
export class AccountCardComponent {
  private readonly auth = inject(AuthStoreService);

  public readonly collapsible = input(false);
  public readonly expanded = model(false);
  /** Fired after any action that should close the host (link click, logout). */
  public readonly navigated = output<void>();

  protected readonly name = computed(() => this.auth.name());
  protected readonly email = computed(() => this.auth.email());
  protected readonly initial = computed(() => this.auth.name().at(0) ?? '');
  protected readonly bodyOpen = computed(() => !this.collapsible() || this.expanded());

  protected readonly rowClass =
    'text-ink hover:bg-surface-subtle flex h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold no-underline transition-colors duration-200';

  protected logout(): void {
    this.navigated.emit();
    this.auth.logout();
  }
}