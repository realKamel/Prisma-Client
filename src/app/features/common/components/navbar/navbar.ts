import { BreakpointObserver } from '@angular/cdk/layout';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { bootstrapList, bootstrapX } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { filter, map } from 'rxjs';
import { LanguageService } from '../../../../core/services/language/language';
import { NotificationBellComponent } from '../../../notification/components/notification-bell/notification-bell';
import {
  navbarEntranceTransition,
  navbarOverlayTransition,
} from '../../../../shared/animations/motion.animations';
import { AuthButtons } from './components/auth-buttons/auth-buttons';
import { NavLinksComponent } from './components/nav-links/nav-links';
import { NavLogoComponent } from './components/nav-logo/nav-logo';
import { ProfileMenuComponent } from './components/profile-menu/profile-menu';
import { ThemeToggleComponent } from './components/theme-toggle/theme-toggle';
import { AuthStoreService } from '../../../../core/services/auth/auth-store.service';
import { ChatStoreService } from '../../../chat/services/chat-store.service';
import { CollapseDirective } from '../../../../shared/directives/collapse/collapse.directive';
import { AccountCardComponent } from './components/account-card/account-card';
import { ContinueChipComponent } from './components/continue-chip/continue-chip';
import { LanguageSwitchComponent } from './components/language-switch/language-switch';
import { PreferencesRowsComponent } from './components/preferences-rows/preferences-rows';
import { Theme, ThemeService } from '../../../../core/services/theme/theme';

/** Below this the bar becomes logo + actions and the links move into the expanding menu. */
const COMPACT_QUERY = '(max-width: 719.98px)';

@Component({
  selector: 'app-navbar',
  imports: [
    AccountCardComponent,
    AuthButtons,
    CollapseDirective,
    ContinueChipComponent,
    LanguageSwitchComponent,
    NavLinksComponent,
    NavLogoComponent,
    NgIcon,
    NgmMotionDirective,
    NotificationBellComponent,
    PreferencesRowsComponent,
    ProfileMenuComponent,
    ThemeToggleComponent,
    TranslatePipe,
  ],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
  viewProviders: [provideIcons({ bootstrapList, bootstrapX })],
  host: {
    '(document:keydown.escape)': 'closeMenu()',
    '(window:scroll)': 'onScroll()',
  },
})
export class NavbarComponent {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthStoreService);
  private readonly langService = inject(LanguageService);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly theme = inject(ThemeService);

  private readonly header = viewChild.required<ElementRef<HTMLElement>>('header');

  /**
   * Phone menu open state. Kept under its old name so existing
   * `[(isSidebarOpen)]` bindings keep working; the sidebar drawer is gone.
   */
  public readonly isSidebarOpen = model(false);

  /** Set false on pages with no hero behind the bar to keep it solid at the top. */
  public readonly overHero = input(true);

  protected readonly isLoggedIn = computed(() => this.authService.isLoggedIn());
  protected readonly isLightMode = computed(() => this.theme.theme() === ('light' as Theme)
  ); protected readonly chatUnread = inject(ChatStoreService).totalUnread;
  protected readonly navbarEntranceTransition = navbarEntranceTransition;
  protected readonly overlayTransition = navbarOverlayTransition;

  protected readonly isCompact = toSignal(
    this.breakpoints.observe(COMPACT_QUERY).pipe(map((state) => state.matches)),
    { initialValue: this.breakpoints.isMatched(COMPACT_QUERY) },
  );

  protected readonly scrolled = signal(false);
  protected readonly accountExpanded = signal(false);

  /**
   * `--nav-accent` drives the star, the Continue chip, the guest Login pill and
   * the switch thumbs: primary for students, gold for guests (the hero's colour).
   */
  protected readonly accent = computed(() =>
    this.isLoggedIn() || this.isLightMode()
      ? 'var(--color-primary)'
      : 'var(--color-star)'
  );

  protected readonly headerClass = computed(() => {
    const solid = !this.overHero() || this.scrolled() || this.isSidebarOpen();
    const surface = solid ? 'bg-nav backdrop-blur-[20px]' : 'bg-transparent';
    const columns = this.isCompact()
      ? 'grid-cols-[minmax(0,1fr)_auto]'
      : 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]';
    return `${surface} ${columns}`;
  });

  /** Position of the active link, relative to the bar. Drives the star. */
  protected readonly star = signal({ x: 0, w: 0, visible: false });

  constructor() {
    // Lock page scroll while the phone menu is open; released by any closer.
    effect((onCleanup) => {
      const body = this.document.body;
      body.style.overflow = this.isSidebarOpen() ? 'hidden' : '';
      onCleanup(() => (body.style.overflow = ''));
    });

    // Resizing up to tablet/desktop leaves no menu to be open.
    effect(() => {
      if (!this.isCompact()) this.isSidebarOpen.set(false);
    });

    // The menu always opens on the links, never on a half-open account card.
    effect(() => {
      if (this.isSidebarOpen()) untracked(() => this.accountExpanded.set(false));
    });

    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeMenu());

    // Re-place the star when anything that changes link geometry changes.
    effect(() => {
      this.langService.lang();
      this.isLoggedIn();
      this.isCompact();
      this.schedulePlaceStar();
    });

    afterNextRender(() => {
      const header = this.header().nativeElement;

      const resize = new ResizeObserver(() => this.placeStar());
      resize.observe(header);

      // aria-current moves when the route changes; links mount/unmount with @if.
      const mutations = new MutationObserver(() => this.schedulePlaceStar());
      mutations.observe(header, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
        attributeFilter: ['aria-current'],
      });

      void this.document.fonts?.ready.then(() => this.placeStar());

      this.destroyRef.onDestroy(() => {
        resize.disconnect();
        mutations.disconnect();
      });
      this.placeStar();
    });
  }

  protected onScroll(): void {
    this.scrolled.set((this.document.defaultView?.scrollY ?? 0) > 12);
  }

  protected toggleMenu(): void {
    this.isSidebarOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.isSidebarOpen.set(false);
  }

  private schedulePlaceStar(): void {
    this.document.defaultView?.requestAnimationFrame(() => this.placeStar());
  }

  private placeStar(): void {
    const header = this.header().nativeElement;
    const active = header.querySelector<HTMLElement>('nav a[aria-current="page"]');

    if (!active || active.offsetWidth === 0) {
      this.star.update((s) => ({ ...s, visible: false }));
      return;
    }

    const bar = header.getBoundingClientRect();
    const rect = active.getBoundingClientRect();
    this.star.set({ x: rect.left - bar.left, w: rect.width, visible: true });
  }
}