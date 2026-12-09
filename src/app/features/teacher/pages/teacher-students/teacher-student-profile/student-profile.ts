import { DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  bootstrapArrowRight,
  bootstrapExclamationTriangle,
  bootstrapFileEarmarkText,
  bootstrapInbox,
  bootstrapPeople,
  bootstrapPlusLg,
  bootstrapTelephone,
  bootstrapWhatsapp,
} from '@ng-icons/bootstrap-icons';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { Subscription, forkJoin } from 'rxjs';
import { CountUpDirective } from '../../../../../shared/directives/count-up/count-up.directive';
import { RelativeTimePipe } from '../../../../../shared/pipes/relative-time/relative-time.pipe';
import {
  Student,
  StudentActivity,
  StudentLesson,
  StudentStats,
} from '../../../models/student.model';
import { TeacherStudentsService } from '../../../services/teacher-students.service';

const EMPTY_STATS: StudentStats = { lessons: 0, avgQuiz: 0, hours: 0, pending: 0 };

@Component({
  selector: 'app-student-profile',
  imports: [
    RouterLink,
    DecimalPipe,
    NgmMotionDirective,
    RelativeTimePipe,
    CountUpDirective,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './student-profile.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowRight,
      bootstrapExclamationTriangle,
      bootstrapFileEarmarkText,
      bootstrapInbox,
      bootstrapPeople,
      bootstrapPlusLg,
      bootstrapTelephone,
      bootstrapWhatsapp,
    }),
  ],
})
export class StudentProfilePageComponent {
  private readonly service = inject(TeacherStudentsService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSub?: Subscription;

  // Router input binding captures the ':id' path variable
  public readonly id = input<string>('');

  protected readonly student = signal<Student | null>(null);
  protected readonly lessons = signal<StudentLesson[]>([]);
  protected readonly activities = signal<StudentActivity[]>([]);
  protected readonly stats = signal<StudentStats>(EMPTY_STATS);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected readonly lessonToRemove = signal<StudentLesson | null>(null);
  protected readonly removing = signal(false);

  protected readonly skeletonRows = [1, 2, 3];
  protected readonly skeletonTiles = [1, 2, 3, 4];

  constructor() {
    // Re-runs when the route param changes (same component instance is reused)
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
    this.destroyRef.onDestroy(() => this.loadSub?.unsubscribe());
  }

  protected retry() {
    this.load(this.id());
  }

  private load(id: string) {
    this.loadSub?.unsubscribe();
    this.student.set(null);
    this.lessons.set([]);
    this.activities.set([]);
    this.stats.set(EMPTY_STATS);
    this.lessonToRemove.set(null);
    this.removing.set(false);
    this.failed.set(false);

    if (!id) {
      this.failed.set(true);
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.loadSub = forkJoin({
      student: this.service.getStudent(id),
      lessons: this.service.getStudentLessons(id),
      activities: this.service.getStudentActivities(id),
      stats: this.service.getStudentStats(id),
    }).subscribe({
      next: ({ student, lessons, activities, stats }) => {
        this.student.set(student);
        this.lessons.set(lessons);
        this.activities.set(activities);
        this.stats.set(stats);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  // ── Remove access ──────────────────────────────────────────────────────────

  protected openRemoveModal(lesson: StudentLesson) {
    this.lessonToRemove.set(lesson);
  }

  @HostListener('document:keydown.escape')
  protected closeRemoveModal() {
    if (this.removing()) return;
    this.lessonToRemove.set(null);
  }

  protected confirmRemove() {
    const lesson = this.lessonToRemove();
    if (!lesson || this.removing()) return;

    this.removing.set(true);
    this.service
      .revokeLessonAccess(this.id(), lesson.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.lessons.update((prev) => prev.filter((l) => l.id !== lesson.id));
          this.stats.update((s) => ({ ...s, lessons: Math.max(0, s.lessons - 1) }));
          this.removing.set(false);
          this.lessonToRemove.set(null);
          toast.success(this.translate.instant('TEACHER.STUDENT_PROFILE.TOAST.REMOVED'));
        },
        error: () => {
          this.removing.set(false);
          toast.error(this.translate.instant('TEACHER.STUDENT_PROFILE.TOAST.REMOVE_FAILED'));
        },
      });
  }

  // ── Computed ───────────────────────────────────────────────────────────────

  protected readonly lessonsCountKey = computed(() =>
    this.lessons().length === 1
      ? 'TEACHER.STUDENT_PROFILE.LESSONS.COUNT_ONE'
      : 'TEACHER.STUDENT_PROFILE.LESSONS.COUNT_MANY',
  );

  protected readonly whatsappTargetsParent = computed(() => !!this.student()?.parentPhone);

  protected readonly whatsappLink = computed(() => {
    const s = this.student();
    const digits = (s?.parentPhone || s?.phone || '').replace(/\D/g, '');
    if (!digits) return null;
    const intl = digits.startsWith('20')
      ? digits
      : digits.startsWith('0')
        ? `2${digits}`
        : `20${digits}`;
    return `https://wa.me/${intl}`;
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  protected getInitials(name: string | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.length >= 2 ? parts[0][0] + parts[1][0] : parts[0][0];
  }

  protected progressPct(l: StudentLesson): number {
    return Math.min(Math.max(Number(l.progress) || 0, 0), 100);
  }
}