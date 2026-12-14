import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  input,
  OnInit,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  bootstrapBookmarkFill,
  bootstrapExclamationTriangle,
  bootstrapFolder2Open,
  bootstrapInbox,
  bootstrapInfoCircleFill,
  bootstrapJournalCheck,
  bootstrapLayersFill,
  bootstrapLightningFill,
  bootstrapTrophyFill,
  bootstrapXLg,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { catchError, forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import { TOUR_KEYS, TourStep } from '../../../../core/models/tour.model';
import { AuthStoreService } from '../../../../core/services/auth/auth-store.service';
import { EnrollmentService } from '../../../../core/services/enrollment/enrollment.service';
import { autoStartTour } from '../../../../core/services/tours/auto-start-tour';
import { TourService } from '../../../../core/services/tours/tour.service';
import {
  Assignment,
  AssignmentSubmission,
  LessonPlayerResult,
  Material,
  Quiz,
  Section,
} from '../../../../domain/lessons/models/Lesson-player.model';
import { LessonService } from '../../../../domain/lessons/services/lesson.service';
import {
  lessonCelebration,
  prefersReducedMotion,
} from '../../../../shared/animations/Lesson-celebration.animations';
import {
  pageEntranceInitial,
  sectionRevealEnter,
  sectionRevealTransition,
  stateSwapTransition,
} from '../../../../shared/animations/motion.animations';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb';
import { TourStepDirective } from '../../../../shared/directives/tour-step/tour-step.directive';
import { BookmarksState } from './bookmarks.state';
import { AboutTabComponent } from './components/about-tab/about-tab';
import { AssignmentTab } from './components/assignment-tab/assignment-tab';
import {
  ExtraKind,
  LessonExtra,
  LessonExtrasComponent,
} from './components/lesson-extras/lesson-extras';
import { MaterialsTabComponent } from './components/materials-tab/materials-tab';
import { buildWatermarkText } from './components/player-watermark/player-watermark';
import { QuizTab } from './components/quiz-tab/quiz-tab';
import { SectionSidebarComponent } from './components/section-sidebar/section-sidebar';
import { VideoJsPlayerComponent } from './components/videojs-player/videojs-player';
import { ContinueLearningStore } from '../../../common/components/navbar/components/continue-chip/continue-learning.store';

interface TabDef {
  id: 'about' | 'materials';
  labelKey: string;
  icon: string;
}

type StageKind = 'lecture' | ExtraKind;

/** Quiz and assignment answer 404 when the lesson carries none; anything else stays a real error. */
function orMissing<T>(fallback: T): (error: unknown) => Observable<T> {
  return (error) =>
    error instanceof HttpErrorResponse && error.status === 404
      ? of(fallback)
      : throwError(() => error);
}

@Component({
  selector: 'app-lesson-player',
  imports: [
    AboutTabComponent,
    AssignmentTab,
    QuizTab,
    SectionSidebarComponent,
    LessonExtrasComponent,
    MaterialsTabComponent,
    BreadcrumbComponent,
    VideoJsPlayerComponent,
    NgIcon,
    NgTemplateOutlet,
    NgmMotionDirective,
    TranslatePipe,
    TourStepDirective,
  ],
  templateUrl: './lesson-player.html',
  // One bookmarks list per lesson page, shared by the player, the sidebar panel and its badge.
  providers: [BookmarksState],
  viewProviders: [
    provideIcons({
      bootstrapExclamationTriangle,
      bootstrapFolder2Open,
      bootstrapInbox,
      bootstrapInfoCircleFill,
      bootstrapTrophyFill,
      bootstrapXLg,
    }),
  ],
})
export class LessonPlayerPageComponent implements OnInit {
  private readonly lessonService = inject(LessonService);
  private readonly enrollmentService = inject(EnrollmentService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly translate = inject(TranslateService);
  private readonly continueStore = inject(ContinueLearningStore);

  protected readonly bookmarks = inject(BookmarksState);
  private readonly player = viewChild(VideoJsPlayerComponent);

  public readonly id = input<string>();
  private readonly auth = inject(AuthStoreService);

  protected readonly watermarkText = computed(() => {
    return buildWatermarkText(this.auth.name(), this.auth.email());
  });

  protected readonly activeTab = signal<TabDef['id']>('about');
  protected readonly activeSection = signal<Section | null>(null);
  protected readonly lesson = signal<LessonPlayerResult | null>(null);
  protected readonly quiz = signal<Quiz | null>(null);
  protected readonly assignment = signal<Assignment | null>(null);
  protected readonly materials = signal<Material[]>([]);
  protected readonly assignmentSubmission = signal<AssignmentSubmission | null>(null);
  protected readonly loadError = signal<boolean>(false);

  protected readonly breadcrumbItems = computed(() => [
    { labelKey: 'LESSON_PLAYER.BREADCRUMB.LESSONS', link: '/lessons' },
    { label: this.lesson()?.title ?? '' },
  ]);

  private readonly activeStage = signal<StageKind>('lecture');

  protected readonly fx = lessonCelebration;
  protected readonly reducedMotion = prefersReducedMotion();
  protected readonly justCompletedSectionId = signal<number | null>(null);
  protected readonly showCelebration = signal(false);
  private justCompletedTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly returnedFromQuiz =
    new URLSearchParams(window.location.search).get('quiz') === 'done';

  private enrollmentCompletionSent = false;
  private readonly completingSectionIds = new Set<number>();

  protected readonly sectionRevealEnterInit = pageEntranceInitial;
  protected readonly sectionRevealAnimate = sectionRevealEnter;
  protected readonly sectionRevealTransition = sectionRevealTransition;
  protected readonly stateTransition = stateSwapTransition;

  protected readonly tabs: TabDef[] = [
    { id: 'about', labelKey: 'LESSON_PLAYER.TABS.ABOUT', icon: 'bootstrapInfoCircleFill' },
    { id: 'materials', labelKey: 'LESSON_PLAYER.TABS.MATERIALS', icon: 'bootstrapFolder2Open' },
  ];
  private readonly tours = inject(TourService);

  /** Set when the player tour is about to run; lets the extras card show placeholders. */
  private readonly tourPreview = signal(false);

  protected readonly previewExtras = computed(
    () =>
      this.tourPreview() &&
      this.extraItems().length === 0 &&
      !this.tours.seenTours().has(TOUR_KEYS.student.player),
  );

  /** Real extras, or two locked placeholders for the tour when the lesson has none. */
  protected readonly shownExtras = computed<LessonExtra[]>(() =>
    this.previewExtras()
      ? [
          { kind: 'quiz', isDone: false },
          { kind: 'assignment', isDone: false },
        ]
      : this.extraItems(),
  );

  private readonly tourSteps: TourStep[] = [
    {
      element: '[data-tour-step="student-player-video"]',
      titleKey: 'TOUR.STUDENT.PLAYER.VIDEO.TITLE',
      descriptionKey: 'TOUR.STUDENT.PLAYER.VIDEO.DESCRIPTION',
      icon: bootstrapLightningFill,
    },
    {
      element: '[data-tour-step="student-player-sections"]',
      titleKey: 'TOUR.STUDENT.PLAYER.SECTIONS.TITLE',
      descriptionKey: 'TOUR.STUDENT.PLAYER.SECTIONS.DESCRIPTION',
      icon: bootstrapLayersFill,
    },
    {
      element: '[data-tour-step="student-player-bookmarks"]',
      titleKey: 'TOUR.STUDENT.PLAYER.BOOKMARKS.TITLE',
      descriptionKey: 'TOUR.STUDENT.PLAYER.BOOKMARKS.DESCRIPTION',
      icon: bootstrapBookmarkFill,
    },
    {
      element: '[data-tour-step="student-player-extras"]',
      titleKey: 'TOUR.STUDENT.PLAYER.EXTRAS.TITLE',
      descriptionKey: 'TOUR.STUDENT.PLAYER.EXTRAS.DESCRIPTION',
      icon: bootstrapJournalCheck,
    },
    {
      element: '[data-tour-step="student-player-tabs"]',
      titleKey: 'TOUR.STUDENT.PLAYER.TABS.TITLE',
      descriptionKey: 'TOUR.STUDENT.PLAYER.TABS.DESCRIPTION',
      side: 'top',
      icon: bootstrapInfoCircleFill,
    },
  ];

  protected readonly activeTabIndex = computed(() =>
    this.tabs.findIndex((t) => t.id === this.activeTab()),
  );

  // True once every section in the lesson is marked completed
  protected readonly allSectionsCompleted = computed(() => {
    const sections = this.lesson()?.sections ?? [];
    return sections.length > 0 && sections.every((s) => s.isCompleted);
  });

  protected readonly stage = computed<StageKind>(() => {
    const requested = this.activeStage();
    if (requested === 'lecture') return 'lecture';

    if (!this.allSectionsCompleted()) return 'lecture';
    if (requested === 'quiz' && !this.quiz()) return 'lecture';
    if (requested === 'assignment' && !this.assignment()) return 'lecture';
    return requested;
  });

  protected readonly activeExtraKind = computed<ExtraKind | null>(() => {
    const stage = this.stage();
    return stage === 'lecture' ? null : stage;
  });

  protected readonly playerSections = computed(() => {
    const section = this.activeSection();
    return section ? [section] : [];
  });

  /** A bookmark needs a playing video, so only the lecture stage with a video allows it. */
  protected readonly canAddBookmark = computed(
    () => this.stage() === 'lecture' && !!this.activeSection()?.contentUrl,
  );

  protected readonly extraItems = computed<LessonExtra[]>(() => {
    const items: LessonExtra[] = [];

    const quiz = this.quiz();
    if (quiz) {
      items.push({ kind: 'quiz', isDone: quiz.isAttempted });
    }

    if (this.assignment()) {
      items.push({ kind: 'assignment', isDone: this.assignmentSubmission() !== null });
    }
    return items;
  });

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.justCompletedTimer));

    effect(() => {
      const lesson = this.lesson();
      if (!lesson) return;

      const sections = lesson.sections;
      const seconds = (s: Section) => s.duration?.seconds ?? 0;
      // 1 for a completed section, otherwise the watched fraction
      const watched = (s: Section) =>
        s.isCompleted ? 1 : Math.min(100, Math.max(0, s.progress ?? 0)) / 100;

      const totalSeconds = sections.reduce((sum, s) => sum + seconds(s), 0);
      const ratio = totalSeconds
        ? sections.reduce((sum, s) => sum + seconds(s) * watched(s), 0) / totalSeconds
        : sections.reduce((sum, s) => sum + watched(s), 0) / (sections.length || 1);

      const target = lesson.isEnrollmentCompleted
        ? null
        : {
          title: lesson.title,
          route: ['/lessons', this.id(), 'watch'],
          progress: Math.min(99, Math.round(ratio * 100)),
        };

      untracked(() => this.continueStore.target.set(target));
    });

    // New lecture → new player → new bookmark list.
    effect(() => {
      const sectionId = this.activeSection()?.sectionId ?? null;
      untracked(() => this.bookmarks.setSection(sectionId));
    });
    autoStartTour({
      key: TOUR_KEYS.student.player,
      steps: () => this.tourSteps,
      ready: () =>
        !!this.lesson() &&
        !this.loadError() &&
        this.stage() === 'lecture' &&
        !this.showCelebration(),
      onReady: () => this.tourPreview.set(true),
      onSkip: () => this.tourPreview.set(false),
    });
  }

  public ngOnInit(): void {
    this.loadLesson();

    if (this.returnedFromQuiz) {
      this.activeStage.set('quiz');
    }
  }

  protected retry(): void {
    this.lesson.set(null);
    this.activeSection.set(null);
    this.materials.set([]);
    this.assignmentSubmission.set(null);
    this.loadLesson();
  }

  private loadLesson(): void {
    this.loadError.set(false);

    const lessonId = this.id() ?? '';

    // The player payload no longer carries the quiz, assignment or materials, so those are
    // requested alongside it. Quiz and assignment answer 404 when the lesson has none.
    this.lessonService
      .getLessonPlayerDetails(lessonId)
      .pipe(
        switchMap((player) =>
          forkJoin({
            quiz: this.lessonService
              .getLessonQuizDetails(lessonId)
              .pipe(catchError(orMissing<Quiz | null>(null))),
            assignment: this.lessonService
              .getLessonAssignmentDetails(lessonId)
              .pipe(catchError(orMissing<Assignment | null>(null))),
            materials: this.lessonService
              .getLessonMaterials(lessonId)
              .pipe(catchError(orMissing<Material[]>([]))),
          }).pipe(map((extras) => ({ player, ...extras }))),
        ),
      )
      .subscribe({
        next: ({ player, quiz, assignment, materials }) => {
          const res: LessonPlayerResult = {
            ...player,
            sections: [...player.sections].sort((a, b) => a.id - b.id),
          };
          this.lesson.set(res);
          this.quiz.set(quiz);
          this.assignment.set(assignment);
          this.materials.set(materials);

          const current = res.sections.find((s) => !s.isCompleted) ?? res.sections[0] ?? null;
          this.activeSection.set(current);

          this.enrollmentCompletionSent = res.isEnrollmentCompleted;

          if (current) this.completeIfNoVideo(current);

          if (assignment) {
            this.loadAssignmentSubmission(res.id);
          }

          this.checkAndMarkEnrollmentComplete(this.returnedFromQuiz);
        },
        error: (err) => {
          console.error('Failed to load lesson:', err);
          this.loadError.set(true);
        },
      });
  }

  private loadAssignmentSubmission(lessonId: string): void {
    this.lessonService.getAssignmentSubmission(lessonId).subscribe({
      next: (submission) => {
        this.assignmentSubmission.set(submission);
        this.checkAndMarkEnrollmentComplete(this.returnedFromQuiz);
      },
      error: (err) => console.error('Failed to load assignment submission:', err),
    });
  }

  private checkAndMarkEnrollmentComplete(celebrate = false): void {
    if (this.enrollmentCompletionSent) return;

    const lesson = this.lesson();
    if (!lesson || lesson.isEnrollmentCompleted) return;

    const quiz = this.quiz();
    const quizDone = !quiz || quiz.isAttempted;
    const assignmentDone = !this.assignment() || this.assignmentSubmission() !== null;

    if (this.allSectionsCompleted() && quizDone && assignmentDone) {
      this.markEnrollmentCompleted(celebrate);
    }
  }

  private markEnrollmentCompleted(celebrate: boolean): void {
    if (this.enrollmentCompletionSent) return;
    this.enrollmentCompletionSent = true;

    const lesson = this.lesson();
    if (!lesson || lesson.isEnrollmentCompleted) return;

    this.enrollmentService.markEnrollmentCompleted(lesson.enrollmentId).subscribe({
      next: () => {
        // Keeps the header badge in sync without needing a reload.
        this.lesson.update((l) => (l ? { ...l, isEnrollmentCompleted: true } : l));
        if (celebrate) {
          this.showCelebration.set(true);
        }
      },
      error: (err) => {
        this.enrollmentCompletionSent = false;
        console.error('Failed to mark enrollment as completed:', err);
      },
    });
  }

  protected onSectionCompleted(sectionId?: number): void {
    const currentLesson = this.lesson();
    const active = this.activeSection();
    const targetId = sectionId ?? active?.id;
    if (targetId === undefined || !currentLesson) return;

    // Immutable update: new section object, new array, new lesson object.
    // Mutating in place leaves the array reference unchanged, so signal inputs
    // downstream (the sidebar) skip the update — fatal in a zoneless app.
    const sections = currentLesson.sections.map((sec) =>
      sec.id === targetId ? { ...sec, isCompleted: true } : sec,
    );
    this.lesson.set({ ...currentLesson, sections });

    if (active?.id === targetId) {
      this.activeSection.set({ ...active, isCompleted: true });
    }

    this.celebrateSection(
      targetId,
      sections.every((sec) => sec.isCompleted),
    );
    this.checkAndMarkEnrollmentComplete(true);
  }

  /** Chapters stream from the signed CDN URL; early uploads only carry the legacy URL. */
  protected videoSource(section: Section): string | null {
    return section.playbackUrls ?? section.contentUrl;
  }

  private completeIfNoVideo(section: Section): void {
    const latest = this.lesson()?.sections.find((s) => s.id === section.id);
    if (!latest || latest.isCompleted || this.videoSource(latest)) return;
    if (this.completingSectionIds.has(latest.id)) return;

    this.completingSectionIds.add(latest.id);

    this.lessonService
      .startSectionProgress(latest.sectionId)
      .pipe(switchMap(() => this.lessonService.completeSectionProgress(latest.sectionId)))
      .subscribe({
        next: () => {
          this.completingSectionIds.delete(latest.id);
          this.onSectionCompleted(latest.id);
        },
        error: (err) => {
          this.completingSectionIds.delete(latest.id);
          console.error('Failed to mark section as completed', err);
        },
      });
  }

  private celebrateSection(sectionId: number, isLast: boolean): void {
    this.justCompletedSectionId.set(sectionId);
    clearTimeout(this.justCompletedTimer);
    this.justCompletedTimer = setTimeout(() => this.justCompletedSectionId.set(null), 1600);

    if (!isLast) {
      toast.success(this.translate.instant('LESSON_PLAYER.TOAST.SECTION_DONE'));
      return;
    }

    const hasQuiz = !!this.quiz();
    const hasAssignment = !!this.assignment();

    if (hasQuiz && hasAssignment) {
      toast.success(this.translate.instant('LESSON_PLAYER.TOAST.ALL_DONE_QUIZ_ASSIGNMENT'));
    } else if (hasQuiz) {
      toast.success(this.translate.instant('LESSON_PLAYER.TOAST.ALL_DONE_QUIZ'));
    } else if (hasAssignment) {
      toast.success(this.translate.instant('LESSON_PLAYER.TOAST.ALL_DONE_ASSIGNMENT'));
    } else {
      toast.success(this.translate.instant('LESSON_PLAYER.TOAST.ALL_DONE'));
    }
  }

  protected dismissCelebration(): void {
    this.showCelebration.set(false);
  }

  protected onAssignmentSubmitted(submission: AssignmentSubmission): void {
    this.assignmentSubmission.set(submission);
    this.checkAndMarkEnrollmentComplete(true);
  }

  protected onAssignmentDeleted(): void {
    this.assignmentSubmission.set(null);
  }

  protected onSectionSelected(item: Section): void {
    const sections = this.lesson()?.sections ?? [];
    const itemIndex = sections.findIndex((sec) => sec.id === item.id);
    const nextRequiredIndex = sections.findIndex((sec) => !sec.isCompleted);

    const isReachable = item.isCompleted || itemIndex === nextRequiredIndex;
    if (!isReachable) {
      toast.warning(this.translate.instant('LESSON_PLAYER.TOAST.FINISH_CURRENT'));
      return;
    }

    this.activeStage.set('lecture');
    this.activeSection.set(item);
    this.completeIfNoVideo(item);
  }

  protected onExtraSelected(kind: ExtraKind): void {
    if (!this.allSectionsCompleted()) {
      toast.warning(this.translate.instant('LESSON_PLAYER.TOAST.FINISH_ALL_FIRST'));
      return;
    }
    this.activeStage.set(kind);
  }

  protected onBookmarkSeek(seconds: number): void {
    // From the quiz or assignment stage, go back to the lecture first.
    if (this.stage() !== 'lecture') this.activeStage.set('lecture');

    const seek = () => this.player()?.seekTo(seconds);
    if (this.player()) seek();
    else afterNextRender(seek, { injector: this.injector });
  }

  protected onBookmarkAdd(): void {
    const player = this.player();
    if (!player || this.bookmarks.isFull()) return;

    this.bookmarks.add(Math.floor(player.getCurrentTime() ?? 0)).subscribe((ok) => {
      if (!ok) toast.error(this.translate.instant('BOOKMARKS.ERRORS.GENERIC'));
    });
  }

  protected setTab(tab: TabDef): void {
    this.activeTab.set(tab.id);
  }
}
