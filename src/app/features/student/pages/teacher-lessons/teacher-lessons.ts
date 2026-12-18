import {
  Component,
  computed,
  debounced,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import {
  bootstrapExclamationTriangle,
  bootstrapFunnel,
  bootstrapInbox,
  bootstrapPlayCircle,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { TOUR_KEYS, TourStep } from '../../../../core/models/tour.model';
import { autoStartTour } from '../../../../core/services/tours/auto-start-tour';
import { Lesson, StudentEnrollmentStatus } from '../../../../domain/lessons/models/lesson.model';
import {
  cardEntranceTransition,
  pageEntranceTransition,
  stateSwapTransition,
} from '../../../../shared/animations/motion.animations';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb';
import { PaginatorComponent } from '../../../../shared/components/paginator/paginator';
import { SearchInputComponent } from '../../../../shared/components/search-input/search-input.component';
import { TourStepDirective } from '../../../../shared/directives/tour-step/tour-step.directive';
import { LessonCardComponent } from '../lessons/lesson-card/lesson-card';
import { TeacherLessonsStore } from './teacher-lessons-store';

type FilterKey = 'all' | StudentEnrollmentStatus;

@Component({
  selector: 'app-teacher-lessons',
  imports: [
    BreadcrumbComponent,
    PaginatorComponent,
    NgIcon,
    TranslatePipe,
    NgmMotionDirective,
    LessonCardComponent,
    SearchInputComponent,
    TourStepDirective,
  ],
  viewProviders: [provideIcons({ bootstrapExclamationTriangle, bootstrapInbox })],
  templateUrl: './teacher-lessons.html',
})
export class TeacherLessonsComponent {
  private readonly store = inject(TeacherLessonsStore);
  private readonly translate = inject(TranslateService);
  private readonly SEARCH_DEBOUNCE_MS = 400;

  /** Teacher guid coming from the `teachers/:id` route param. */
  public readonly id = input.required<string>();

  protected readonly pageTransition = pageEntranceTransition;
  protected readonly cardTransition = cardEntranceTransition;
  protected readonly stateTransition = stateSwapTransition;

  // Read-only selectors from the signal store
  protected readonly lessons = this.store.lessons;
  protected readonly isLoading = this.store.isLoading;
  protected readonly loadError = this.store.error;
  protected readonly totalLessons = this.store.totalLessons; // server totalRecords
  protected readonly totalPages = this.store.totalPages;
  protected readonly pageNumber = this.store.pageNumber;
  protected readonly pageSize = this.store.pageSize; // ASSUMED: add to the store

  // Local UI state
  protected readonly activeFilter = signal<FilterKey>('all');
  protected readonly searchQuery = signal('');

  private readonly debouncedSearchQuery = debounced(this.searchQuery, this.SEARCH_DEBOUNCE_MS);
  private readonly tourSteps: TourStep[] = [
    {
      element: '[data-tour-step="student-lessons-filters"]',
      titleKey: 'TOUR.STUDENT.LESSONS.FILTERS.TITLE',
      descriptionKey: 'TOUR.STUDENT.LESSONS.FILTERS.DESCRIPTION',
      side: 'bottom',
      icon: bootstrapFunnel,
    },
    {
      element: '[data-tour-step="student-lessons-card"]',
      titleKey: 'TOUR.STUDENT.LESSONS.CARD.TITLE',
      descriptionKey: 'TOUR.STUDENT.LESSONS.CARD.DESCRIPTION',
      icon: bootstrapPlayCircle,
    },
  ];

  // Immutable config
  protected readonly filters: { key: FilterKey; labelKey: string }[] = [
    { key: 'all', labelKey: 'TEACHER.LESSONS.FILTERS.ALL' },
    { key: 'available', labelKey: 'TEACHER.LESSONS.FILTERS.AVAILABLE' },
    { key: 'active', labelKey: 'TEACHER.LESSONS.FILTERS.ACTIVE' },
    { key: 'locked', labelKey: 'TEACHER.LESSONS.FILTERS.LOCKED' },
    { key: 'expired', labelKey: 'TEACHER.LESSONS.FILTERS.EXPIRED' },
  ];

  protected readonly skeletonCards = [0, 1, 2, 3, 4, 5];
  protected readonly skeletonChips = [0, 1, 2, 3, 4];

  /** Teacher name derived from the first loaded lesson (all items share it). */
  protected readonly teacherName = computed(
    () =>
      this.lessons()[0]?.teacherName ?? this.translate.instant('TEACHER.LESSONS.FALLBACK_NAME'),
  );

  protected readonly breadcrumbItems = computed(() => [
    { labelKey: 'TEACHER.LESSONS.BREADCRUMB.TEACHERS', link: '/teachers' },
    { label: this.teacherName() },
  ]);

  /** Chip counters: All = server total, the rest count within the loaded page. */
  protected readonly counts = computed<Record<FilterKey, number>>(() => {
    const list = this.lessons();
    return {
      all: this.totalLessons(),
      active: list.filter((l) => l.status === 'active').length,
      locked: list.filter((l) => l.status === 'locked').length,
      expired: list.filter((l) => l.status === 'expired').length,
      done: list.filter((l) => l.status === 'done').length,
      suspended: list.filter((l) => l.status === 'suspended').length,
      available: list.filter((l) => l.status === 'available').length,
    };
  });

  /** Client-side status filter applied to the currently loaded page. */
  protected readonly filteredLessons = computed<Lesson[]>(() => {
    const list = this.lessons();
    const filter = this.activeFilter();
    return filter === 'all' ? list : list.filter((l) => l.status === filter);
  });

  constructor() {
    // Load the catalog for the current teacher; also reacts to route param changes.
    effect(() => {
      const teacherId = this.id();
      untracked(() => {
        if (teacherId) this.store.loadLessons(teacherId);
      });
    });

    // Fire the server-side keyword search once the debounced query settles.
    effect(() => {
      const query = this.debouncedSearchQuery.value();
      untracked(() => this.store.setKeyword(query ?? ''));
    });

    autoStartTour({
      key: TOUR_KEYS.student.lessons,
      steps: () => this.tourSteps,
      ready: () => !this.isLoading() && this.filteredLessons().length > 0,
    });
  }

  protected setFilter(filter: FilterKey): void {
    this.activeFilter.set(filter);
  }

  protected goToPage(page: number): void {
    this.store.goToPage(page);
  }

  protected retry(): void {
    this.activeFilter.set('all');
    this.store.loadLessons(this.id());
  }

  /** Caps the stagger so a long page of cards doesn't take seconds to finish. */
  protected cardDelay(index: number): number {
    return 0.25 + Math.min(index, 8) * 0.06;
  }
}