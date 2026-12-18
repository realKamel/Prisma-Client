import { Component, computed, inject, input, output } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircleHelp,
  lucideClipboardList,
  lucideHistory,
  lucideHome,
  lucideMail,
  lucideMessageCircleMore,
  lucideUsers,
} from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { NavLink } from '../../../../../../shared/models/navigation.model';
import { ChatStoreService } from '../../../../../chat/services/chat-store.service';

type NavItem = NavLink & { match: IsActiveMatchOptions; badge?: 'chat' };

/** `/teachers/12` keeps "Teachers" active. */
const SECTION: IsActiveMatchOptions = {
  paths: 'subset',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
};
/** Same-page anchors such as `/#how`. */
const FRAGMENT: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'exact',
};

const GUEST_LINKS: NavItem[] = [
  { labelKey: 'NAVBAR.TEACHERS', path: '/teachers', icon: 'lucideUsers', match: SECTION },
  { labelKey: 'NAVBAR.HOW_TO_SUBSCRIBE', path: '/', fragment: 'how', icon: 'lucideCircleHelp', match: FRAGMENT },
  { labelKey: 'NAVBAR.CONTACT_US', path: '/contact-us', icon: 'lucideMail', match: SECTION },
];

const AUTH_LINKS: NavItem[] = [
  { labelKey: 'NAVBAR.HOME', path: '/my-dashboard', icon: 'lucideHome', match: SECTION },
  { labelKey: 'NAVBAR.TEACHERS', path: '/teachers', icon: 'lucideUsers', match: SECTION },
  { labelKey: 'NAVBAR.MESSAGES', path: '/messages', icon: 'lucideMessageCircleMore', match: SECTION, badge: 'chat' },
  { labelKey: 'NAVBAR.HISTORY', path: '/history', icon: 'lucideHistory', match: SECTION },
  { labelKey: 'NAVBAR.QUIZZES', path: '/quizzes', icon: 'lucideClipboardList', match: SECTION },
];

/**
 * One list, two presentations. `bar`: horizontal links whose labels collapse to
 * icons (active one keeps its label) below 1000px of navbar width. `list`: the
 * phone menu rows, which stagger in once `revealed` flips.
 *
 * The active link carries `aria-current="page"`; the navbar reads that to place
 * the star, so keep it.
 */
@Component({
  selector: 'app-nav-links',
  imports: [RouterLink, RouterLinkActive, NgIcon, TranslatePipe],
  viewProviders: [
    provideIcons({
      lucideCircleHelp,
      lucideClipboardList,
      lucideHistory,
      lucideHome,
      lucideMail,
      lucideMessageCircleMore,
      lucideUsers,
    }),
  ],
  templateUrl: './nav-links.html',
})
export class NavLinksComponent {
  private readonly chatUnread = inject(ChatStoreService).totalUnread;

  public readonly isLoggedIn = input.required<boolean>();
  public readonly variant = input<'bar' | 'list'>('bar');
  /** List variant only: flips true when the phone menu opens, to stagger rows in. */
  public readonly revealed = input(true);
  public readonly navigated = output<void>();

  protected readonly items = computed(() => (this.isLoggedIn() ? AUTH_LINKS : GUEST_LINKS));

  protected badge(item: NavItem): string | null {
    const count = item.badge === 'chat' ? this.chatUnread() : 0;
    if (count <= 0) return null;
    return count > 99 ? '99+' : String(count);
  }
}