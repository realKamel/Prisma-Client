import { CdkConnectedOverlay, ConnectedPosition } from '@angular/cdk/overlay';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown } from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthStoreService } from '../../../../../../core/services/auth/auth-store.service';
import { AccountCardComponent } from '../account-card/account-card';

/**
 * Tablet/desktop avatar + popover. Collapses to an initials circle when the bar
 * is tight (container query on the navbar). Not mounted on phones, where the
 * account card lives inside the expanding navbar instead.
 */
@Component({
  selector: 'app-profile-menu',
  imports: [CdkConnectedOverlay, CdkTrapFocus, NgIcon, TranslatePipe, AccountCardComponent],
  viewProviders: [provideIcons({ lucideChevronDown })],
  templateUrl: './profile-menu.html',
})
export class ProfileMenuComponent {
  private readonly auth = inject(AuthStoreService);
  private readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');

  protected readonly isOpen = signal(false);
  protected readonly name = computed(() => this.auth.name());
  protected readonly initial = computed(() => this.auth.name().at(0) ?? '');

  protected readonly positions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 12 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -12 },
  ];

  protected onOutsideClick(event: MouseEvent): void {
    // The trigger toggles itself; every other outside click closes.
    if (!this.trigger().nativeElement.contains(event.target as Node)) this.isOpen.set(false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    this.isOpen.set(false);
    this.trigger().nativeElement.focus();
  }
}