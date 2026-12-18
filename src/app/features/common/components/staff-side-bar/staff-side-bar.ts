import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedOverlayPositionChange, ConnectedPosition } from '@angular/cdk/overlay';
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown, lucideChevronsLeft } from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { TourStepDirective } from '../../../../shared/directives/tour-step/tour-step.directive';
import { NavItem } from '../../../../shared/models/navigation.model';
import { NotificationBellComponent } from '../../../notification/components/notification-bell/notification-bell';
import { StaffAccountMenu } from './staff-account-menu/staff-account-menu';
import { StaffBrand } from './staff-brand/staff-brand';
import { STAFF_NAV_ICONS } from './utils/staff-nav.config';
import { RailMode } from './utils/staff-nav.model';
import { StaffNavService } from './utils/staff-nav.service';

@Component({
  selector: 'app-staff-side-bar',
  imports: [
    RouterLink,
    NgIcon,
    TranslatePipe,
    TourStepDirective,
    NotificationBellComponent,
    StaffAccountMenu,
    StaffBrand,
    CdkConnectedOverlay,
    CdkOverlayOrigin,
  ],
  templateUrl: './staff-side-bar.html',
  styleUrls: ['./staff-side-bar.css', './utils/staff-nav.css'],
  viewProviders: [provideIcons({ ...STAFF_NAV_ICONS, lucideChevronDown, lucideChevronsLeft })],
})
export class StaffSideBarComponent {
  protected readonly nav = inject(StaffNavService);
  private readonly destroyRef = inject(DestroyRef);

  /** `full` shows labels and accordions; `icons` is the strip with flyouts. Owned by the layout. */
  readonly mode = input.required<RailMode>();
  /** Only `lg` and up can switch between full and icons; below it the strip is permanent. */
  readonly canToggle = input(true);
  readonly expanded = model.required<boolean>();

  private readonly rail = viewChild.required<ElementRef<HTMLElement>>('rail');
  private readonly navEl = viewChild.required<ElementRef<HTMLElement>>('navEl');
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly star = viewChild.required<ElementRef<HTMLElement>>('star');

  /** Accordion: one group open at a time, and the group holding the current page opens itself. */
  protected readonly openGroup = linkedSignal<string | null>(() => this.nav.activeGroup());

  /** Flyout of the icon rail: the group whose children are showing. */
  protected readonly fly = signal<{ item: NavItem; origin: CdkOverlayOrigin } | null>(null);
  protected readonly flyUp = signal(false);
  protected readonly accountOpen = signal(false);

  /** Floating beside the rail; the caret in the template points back at the row it came from. */
  protected readonly flyPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top' },
    { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom' },
  ];
  protected onFlyPosition({ connectionPair }: ConnectedOverlayPositionChange): void {
    this.flyUp.set(connectionPair.originY === 'bottom');
  }
  protected readonly accountPositions: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom' },
    { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top' },
  ];

  private starPlaced = false;

  constructor() {
    effect(() => {
      this.mode();
      untracked(() => {
        this.fly.set(null);
        this.accountOpen.set(false);
      });
    });

    afterRenderEffect(() => {
      this.nav.url();
      this.nav.sections();
      this.openGroup();
      this.mode();
      this.positionStar();
    });
  }

  protected toggleRail(): void {
    this.expanded.update((value) => !value);
  }

  protected onGroup(item: NavItem, origin: CdkOverlayOrigin): void {
    if (this.mode() === 'full') {
      this.openGroup.update((current) => (current === item.id ? null : item.id));
      return;
    }
    this.accountOpen.set(false);
    this.fly.update((current) => (current?.item.id === item.id ? null : { item, origin }));
  }

  protected toggleAccount(): void {
    this.fly.set(null);
    this.accountOpen.update((open) => !open);
  }

  /** An outside click on the trigger itself must not close-then-reopen the popover. */
  protected closeOnOutside(event: MouseEvent, origin: CdkOverlayOrigin, close: () => void): void {
    if (!origin.elementRef.nativeElement.contains(event.target as Node)) close();
  }

  protected closeFly = () => this.fly.set(null);
  protected closeAccount = () => this.accountOpen.set(false);

  protected positionStar(): void {
    const star = this.star().nativeElement;
    const rows = this.navEl().nativeElement.querySelectorAll<HTMLElement>('[data-current]');
    const row = rows[rows.length - 1]; // deepest match: a child comes after its group

    if (!row) {
      star.style.setProperty('--star-o', '0');
      return;
    }

    const rowBox = row.getBoundingClientRect();
    const navBox = this.navEl().nativeElement.getBoundingClientRect();
    const railBox = this.rail().nativeElement.getBoundingClientRect();
    const visible = rowBox.top >= navBox.top - 1 && rowBox.bottom <= navBox.bottom + 1;

    if (!this.starPlaced) {
      star.style.transition = 'none'; // first placement: appear in position instead of sliding in
      this.setStar(star, rowBox.top - railBox.top, rowBox.height, visible);
      void star.getBoundingClientRect();
      star.style.transition = '';
      this.starPlaced = true;
    } else {
      this.setStar(star, rowBox.top - railBox.top, rowBox.height, visible);
    }
  }

  private setStar(star: HTMLElement, y: number, height: number, visible: boolean): void {
    star.style.setProperty('--star-y', `${y}px`);
    star.style.setProperty('--star-h', `${height}px`);
    star.style.setProperty('--star-o', visible ? '1' : '0');
  }
}