import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { AppRole } from '../../../../../core/enums/role-enum';
import { AuthStore } from '../../../../../core/stores/auth.store';
import { NavItem } from '../../../../../shared/models/navigation.model';
import { ChatStoreService } from '../../../../chat/services/chat-store.service';
import { STAFF_NAV } from './staff-nav.config';
import { NavSection, StaffRoleKey } from './staff-nav.model';
import { AuthStoreService } from '../../../../../core/services/auth/auth-store.service';

/**
 * Single source of truth for the staff navigation: role, permission filtering and
 * "where am I". The sidebar, the phone menu and the account menu all read from here,
 * so the role logic that used to be duplicated in the layout and the sidebar lives once.
 */
@Injectable({ providedIn: 'root' })
export class StaffNavService {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStoreService);
  private readonly authStore = inject(AuthStore);

  readonly chatUnread = inject(ChatStoreService).totalUnread;

  readonly url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  readonly roleKey = computed<StaffRoleKey>(() => {
    const role = this.auth.role()?.toString().toLowerCase();
    if (role === AppRole.ADMIN) return 'admin';
    if (role === AppRole.ASSISTANT) return 'assistant';
    return 'teacher';
  });

  readonly isTeacher = computed(() => this.roleKey() === 'teacher');
  readonly roleLabelKey = computed(() => `ROLES.${this.roleKey().toUpperCase()}`);
  readonly userName = computed(() => this.auth.name() ?? '');
  readonly userInitial = computed(() => this.userName().trim().charAt(0) || '؟');

  /** Teachers edit their profile here; admins and assistants have no profile page. */
  readonly profileRoute = computed(() => (this.isTeacher() ? '/dashboard/myprofile' : null));
  readonly accountRoute = '/dashboard/myprofile/account';

  readonly sections = computed<NavSection[]>(() => {
    const permissions = this.authStore.user()?.permissions ?? [];
    const allowed = (item: NavItem) => !item.permission || permissions.includes(item.permission);

    return STAFF_NAV[this.roleKey()]
      .map((section) => ({
        ...section,
        items: section.items.filter(allowed).map((item) =>
          item.children ? { ...item, children: item.children.filter(allowed) } : item,
        ),
      }))
      .filter((section) => section.items.length > 0);
  });

  /**
   * The most specific route that matches the URL wins (a tie goes to the later entry, so
   * a child beats its parent). The dashboard root only matches exactly, otherwise it
   * would claim every page.
   */
  private readonly current = computed<{ leaf: string | null; group: string | null }>(() => {
    const path = this.url().split(/[?#]/)[0].replace(/\/+$/, '');
    let best = { length: -1, leaf: null as string | null, group: null as string | null };

    const consider = (route: string, exact: boolean, leaf: string, group: string | null) => {
      const base = route.replace(/\/+$/, '');
      const matches = path === base || (!exact && path.startsWith(`${base}/`));
      if (matches && base.length >= best.length) best = { length: base.length, leaf, group };
    };

    for (const section of this.sections()) {
      for (const item of section.items) {
        consider(item.route, item.id === 'dashboard', item.id, item.children?.length ? item.id : null);
        for (const child of item.children ?? []) consider(child.route, false, child.id, item.id);
      }
    }

    return { leaf: best.leaf, group: best.group };
  });

  /** Id of the group that holds the current page, or null. Primitive, so consumers only react to real changes. */
  readonly activeGroup = computed(() => this.current().group);

  isCurrent(item: NavItem): boolean {
    const { leaf, group } = this.current();
    return item.id === leaf || item.id === group;
  }

  isChildCurrent(child: NavItem): boolean {
    return child.id === this.current().leaf;
  }
}