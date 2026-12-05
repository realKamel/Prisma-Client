import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { bootstrapExclamationTriangle, bootstrapInbox } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { LessonApiResponse } from '../../../../../domain/lessons/models/lesson-expired';
import { LessonService } from '../../../../../domain/lessons/services/lesson.service';
import {
  contentEntranceAnimate,
  contentEntranceInitial,
  contentEntranceTransition,
  pageEntranceAnimate,
  pageEntranceInitial,
  pageEntranceTransition,
} from '../../../../../shared/animations/motion.animations';
import {
  BreadcrumbComponent,
  BreadcrumbItem,
} from '../../../../../shared/components/breadcrumb/breadcrumb';
import {
  ExpiredLessonCardComponent,
  ExpiredLessonView,
} from './components/expired-lesson-card-component/expired-lesson-card-component';
import {
  RenewalCardComponent,
  RenewalPlanView,
  RenewalStep,
} from './components/renewal-card-component/renewal-card-component';

@Component({
  selector: 'app-lesson-expired',
  imports: [
    NgIcon,
    RouterLink,
    TranslatePipe,
    NgmMotionDirective,
    BreadcrumbComponent,
    ExpiredLessonCardComponent,
    RenewalCardComponent,
  ],
  templateUrl: './lesson-expired.html',
  viewProviders: [provideIcons({ bootstrapExclamationTriangle, bootstrapInbox })],
})
export class LessonExpiredComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly lessonService = inject(LessonService);

  private readonly lessonId = this.route.snapshot.paramMap.get('id') ?? '';

  protected readonly lesson = signal<LessonApiResponse | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly hasError = signal(false);

  /** Which purchase step is being opened, so the card can show a spinner. */
  protected readonly pending = signal<RenewalStep | null>(null);
  protected readonly flowFailed = signal(false);

  protected readonly pageInitial = pageEntranceInitial;
  protected readonly pageAnimate = pageEntranceAnimate;
  protected readonly pageTransition = pageEntranceTransition;

  protected readonly sectionInitial = contentEntranceInitial;
  protected readonly sectionAnimate = contentEntranceAnimate;
  protected readonly sectionTransition = contentEntranceTransition;

  protected readonly breadcrumbItems: BreadcrumbItem[] = [
    { labelKey: 'LESSON.EXPIRED.BREADCRUMB.HOME', link: '/home' },
    { labelKey: 'LESSON.EXPIRED.BREADCRUMB.LESSONS', link: '/lessons' },
    { labelKey: 'LESSON.EXPIRED.BREADCRUMB.EXPIRED' },
  ];

  protected readonly view = computed(() => {
    const data = this.lesson();
    return data ? { card: this.toCard(data), plan: this.toPlan(data) } : null;
  });

  public ngOnInit(): void {
    this.loadLesson();
  }

  protected retry(): void {
    this.hasError.set(false);
    this.isLoading.set(true);
    this.loadLesson();
  }

  /** Same flow as the lesson detail page: set the current lesson, then open the step. */
  protected startFlow(step: RenewalStep): void {
    if (this.pending()) return;

    this.flowFailed.set(false);
    this.pending.set(step);

    this.lessonService.getLessonDetails(this.lessonId).subscribe({
      next: (lesson) => {
        this.lessonService.setCurrentLesson(lesson);
        void this.router.navigate([`/lessons/${lesson.id}/${step}`]);
      },
      error: () => {
        this.flowFailed.set(true);
        this.pending.set(null);
      },
    });
  }

  private loadLesson(): void {
    this.lessonService.getExpiredLessonDetails(this.lessonId).subscribe({
      next: (res) => {
        this.lesson.set(res);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error:', err);
        this.hasError.set(true);
        this.isLoading.set(false);
      },
    });
  }

  private toCard(d: LessonApiResponse): ExpiredLessonView {
    return {
      subject: d.subject ?? '',
      title: d.title ?? '',
      description: d.description ?? '',
      thumbnailUrl: d.url ?? null,
      expiredDaysAgo: this.calcExpiredDays(d.expiredDate),
      progressPercent: d.totalprogress ?? 0,
      videosCount: d.chaptersCount ?? d.chapters?.length ?? 0,
      materialsCount: d.materialsCount ?? 0,
      durationSeconds: (d.chapters ?? []).reduce((sum, c) => sum + c.duration.seconds, 0),
      quizScore: d.degree ?? null,
    };
  }

  private toPlan(d: LessonApiResponse): RenewalPlanView {
    return {
      amount: d.price ?? 0,
      currency: d.money?.currency ?? 'EGP',
      validityDays: d.validityDays ?? null,
    };
  }

  private calcExpiredDays(endDate: string | Date | null | undefined): number {
    if (!endDate) return 0;
    const diff = Date.now() - new Date(endDate).getTime();
    return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
  } 
}