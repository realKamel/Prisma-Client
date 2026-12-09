import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { bootstrapFunnel, bootstrapJournalCheck } from '@ng-icons/bootstrap-icons';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { TOUR_KEYS, TourStep } from '../../../../../core/models/tour.model';
import { autoStartTour } from '../../../../../core/services/tours/auto-start-tour';
import {
  cardEntranceTransition,
  pageEntranceAnimate,
  pageEntranceInitial,
  pageEntranceTransition,
  stateSwapTransition,
} from '../../../../../shared/animations/motion.animations';
import { CountUpDirective } from '../../../../../shared/directives/count-up/count-up.directive';
import { TourStepDirective } from '../../../../../shared/directives/tour-step/tour-step.directive';
import { QuizListItem, QuizStats, QuizStatus } from '../models/quiz-model';
import { PendingModal } from '../pending-modal/pending-modal';
import { QuizCard } from '../quiz-card/quiz-card';
import { QuizzesService } from '../services/quizzes-service';
import { TranslatePipe } from '@ngx-translate/core';

type FilterKey = 'all' | QuizStatus;

@Component({
  selector: 'app-quizzes-list',
  imports: [
    RouterModule,
    QuizCard,
    PendingModal,
    CountUpDirective,
    DecimalPipe,
    NgmMotionDirective,
    TourStepDirective,
    TranslatePipe
  ],
  templateUrl: './quizzes-list.html',
})
export class QuizzesListPageComponent implements OnInit {
  private quizzesService = inject(QuizzesService);

  protected readonly pageInitial = pageEntranceInitial;
  protected readonly pageAnimate = pageEntranceAnimate;
  protected readonly sectionTransition = pageEntranceTransition;
  protected readonly cardTransition = cardEntranceTransition;
  protected readonly quickTransition = stateSwapTransition;

  private readonly tourSteps: TourStep[] = [
    {
      element: '[data-tour-step="student-quiz-filters"]',
      titleKey: 'TOUR.STUDENT.QUIZ.FILTERS.TITLE',
      descriptionKey: 'TOUR.STUDENT.QUIZ.FILTERS.DESCRIPTION',
      side: 'bottom',
      icon: bootstrapFunnel,
    },
    {
      element: '[data-tour-step="student-quiz-card"]',
      titleKey: 'TOUR.STUDENT.QUIZ.CARD.TITLE',
      descriptionKey: 'TOUR.STUDENT.QUIZ.CARD.DESCRIPTION',
      icon: bootstrapJournalCheck,
    },
  ];

  constructor() {
    autoStartTour({
      key: TOUR_KEYS.student.quiz,
      steps: () => this.tourSteps,
      ready: () => !this.isLoading() && !this.errorMessage() && this.filteredQuizzes().length > 0,
    });
  }

  // ── Signals ────────────────────────────────────────────────────
  protected readonly allQuizzes = signal<QuizListItem[]>([]);
  protected readonly stats = signal<QuizStats>({
    total: 0,
    averageScorePercent: 0,
    bestScorePercent: 0,
    newCount: 0,
    pendingCount: 0,
    doneCount: 0,
    missedCount: 0,
    upcomingCount: 0,
    inProgressCount: 0,
  });
  protected readonly activeFilter = signal<FilterKey>('all');
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly isPendingModalVisible = signal(false);

  // ── Computed ───────────────────────────────────────────────────
  protected readonly filteredQuizzes = computed(() => {
    const filter = this.activeFilter();
    const all = this.allQuizzes();
    return filter === 'all' ? all : all.filter((q) => q.status === filter);
  });

  protected readonly filters: { key: FilterKey; labelKey: string }[] = [
    { key: 'all', labelKey: 'STUDENT.QUIZZES.FILTERS.ALL' },
    { key: 'new', labelKey: 'STUDENT.QUIZZES.FILTERS.NEW' },
    { key: 'pending', labelKey: 'STUDENT.QUIZZES.FILTERS.PENDING' },
    { key: 'done', labelKey: 'STUDENT.QUIZZES.FILTERS.DONE' },
    { key: 'missed', labelKey: 'STUDENT.QUIZZES.FILTERS.MISSED' },
    { key: 'upcoming', labelKey: 'STUDENT.QUIZZES.FILTERS.UPCOMING' },
    { key: 'in_progress', labelKey: 'STUDENT.QUIZZES.FILTERS.IN_PROGRESS' },
  ];

  public ngOnInit(): void {
    console.log('ngOnInit fired');
    this.loadQuizzes();
  }

  protected loadQuizzes(): void {
    console.log('loadQuizzes fired');
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.quizzesService.getStudentQuizzes().subscribe({
      next: (res) => {
        console.log('next fired', res);

        this.allQuizzes.set(res.items);
        this.stats.set(res.stats);
        // this.applyFilter('all');

        this.isLoading.set(false);
        console.log('isLoading:', this.isLoading, 'filteredQuizzes:', this.filteredQuizzes.length);
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          err.status === 0 ? 'STUDENT.QUIZZES.ERROR.NETWORK' : 'STUDENT.QUIZZES.ERROR.GENERIC',
        );
        this.isLoading.set(false);
      },
    });
  }

  // ── Helpers ────────────────────────────────────────────────────
  protected applyFilter(key: FilterKey): void {
    this.activeFilter.set(key);
  }

  protected chipCount(key: FilterKey): number {
    const s = this.stats();
    const map: Record<FilterKey, number> = {
      all: s.total,
      new: s.newCount,
      pending: s.pendingCount,
      done: s.doneCount,
      missed: s.missedCount,
      upcoming: s.upcomingCount,
      in_progress: s.inProgressCount,
    };
    return map[key];
  }

  protected trackById(_: number, quiz: QuizListItem): number {
    return quiz.quizId;
  }
}
