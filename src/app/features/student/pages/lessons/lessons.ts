import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  bootstrapExclamationTriangle,
  bootstrapInbox,
  bootstrapSearch,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { Lesson, StudentEnrollmentStatus } from '../../../../domain/lessons/models/lesson.model';
import { LessonService } from '../../../../domain/lessons/services/lesson.service';
import {
  cardEntranceTransition,
  pageEntranceAnimate,
  pageEntranceInitial,
  pageEntranceTransition,
  stateSwapTransition,
} from '../../../../shared/animations/motion.animations';
import {
  BreadcrumbComponent,
  BreadcrumbItem,
} from '../../../../shared/components/breadcrumb/breadcrumb';
import { LessonCardComponent } from './lesson-card/lesson-card';

type FilterKey = 'all' | StudentEnrollmentStatus;

@Component({
  selector: 'app-lessons',
  imports: [LessonCardComponent, BreadcrumbComponent, NgIcon, NgmMotionDirective, TranslatePipe],
  templateUrl: './lessons.html',
  styleUrls: ['./lessons.css'],
  viewProviders: [
    provideIcons({ bootstrapExclamationTriangle, bootstrapInbox, bootstrapSearch }),
  ],
})
export class LessonsComponent implements OnInit {
  private lessonService = inject(LessonService);

  protected readonly pageInitial = pageEntranceInitial;
  protected readonly pageAnimate = pageEntranceAnimate;
  protected readonly pageTransition = pageEntranceTransition;
  protected readonly cardTransition = cardEntranceTransition;
  protected readonly stateTransition = stateSwapTransition;

  // Core State Signals
  protected readonly lessons = signal<Lesson[]>([]);
  protected readonly isLoading = signal<boolean>(true);
  protected readonly hasError = signal<boolean>(false);
  protected readonly activeFilter = signal<FilterKey>('all');

  protected readonly breadcrumbItems: BreadcrumbItem[] = [
    { labelKey: 'LESSON.LIST.BREADCRUMB.HOME', link: '/home' },
    { labelKey: 'LESSON.LIST.BREADCRUMB.LESSONS' },
  ];

  // Immutable Configuration Data
  protected readonly filters: { key: FilterKey; labelKey: string }[] = [
    { key: 'all', labelKey: 'LESSON.LIST.FILTERS.ALL' },
    { key: 'active', labelKey: 'LESSON.LIST.FILTERS.ACTIVE' },
    // { key: 'purchased', labelKey: 'LESSON.LIST.FILTERS.PURCHASED' },
    { key: 'locked', labelKey: 'LESSON.LIST.FILTERS.LOCKED' },
    { key: 'expired', labelKey: 'LESSON.LIST.FILTERS.EXPIRED' },
    { key: 'done', labelKey: 'LESSON.LIST.FILTERS.DONE' },
    { key: 'suspended', labelKey: 'LESSON.LIST.FILTERS.SUSPENDED' },
  ];

  protected readonly counts = computed<Record<FilterKey, number>>(() => {
    const list = this.lessons();
    return {
      all: list.length,
      active: list.filter((l) => l.status === 'active').length,
      // purchased: list.filter((l) => l.status === 'purchased').length,
      locked: list.filter((l) => l.status === 'locked').length,
      expired: list.filter((l) => l.status === 'expired').length,
      done: list.filter((l) => l.status === 'done').length,
      suspended: list.filter((l) => l.status === 'suspended').length,
      available: list.filter((l) => l.status === 'available').length,
    };
  });

  protected readonly filteredLessons = computed<Lesson[]>(() => {
    const list = this.lessons();
    const filter = this.activeFilter();
    return filter === 'all' ? list : list.filter((l) => l.status === filter);
  });

  public ngOnInit(): void {
    this.loadLessons();
  }

  protected retry(): void {
    this.hasError.set(false);
    this.loadLessons();
  }

  protected setFilter(filter: FilterKey): void {
    this.activeFilter.set(filter);
  }

  private loadLessons(): void {
    this.isLoading.set(true);
    this.lessonService.getLessonsCatalog().subscribe({
      next: (data) => {
        this.lessons.set(data.items ?? []);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error:', err);
        this.hasError.set(true);
        this.isLoading.set(false);
      },
    });
  }
}