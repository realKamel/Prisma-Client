import { DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  bootstrapArrowRight,
  bootstrapBook,
  bootstrapCheckLg,
  bootstrapExclamationTriangle,
  bootstrapInbox,
  bootstrapPerson,
  bootstrapSliders,
  bootstrapXLg,
} from '@ng-icons/bootstrap-icons';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { Subscription, forkJoin } from 'rxjs';
import { SearchInputComponent } from '../../../../../shared/components/search-input/search-input.component';
import { GrantLessonRequest, Lesson, Student } from '../../../models/student.model';
import { TeacherStudentsService } from '../../../services/teacher-students.service';

const K = 'TEACHER.GRANT_LESSON';

@Component({
  selector: 'app-grant-lesson',
  imports: [
    FormsModule,
    RouterLink,
    DecimalPipe,
    NgmMotionDirective,
    SearchInputComponent,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './grant-lesson.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowRight,
      bootstrapBook,
      bootstrapCheckLg,
      bootstrapExclamationTriangle,
      bootstrapInbox,
      bootstrapPerson,
      bootstrapSliders,
      bootstrapXLg,
    }),
  ],
})
export class GrantLesson implements OnInit {
  private readonly service = inject(TeacherStudentsService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSub?: Subscription;
  private enrolledSub?: Subscription;
  private preselectedId: string | null = null;

  // Query param (?student=<id>) bound via withComponentInputBinding()
  public readonly student = input<string | null>(null);

  protected readonly students = signal<Student[]>([]);
  protected readonly lessons = signal<Lesson[]>([]);
  protected readonly enrolledLessonIds = signal<Set<number>>(new Set());

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly enrolledLoading = signal(false);
  protected readonly saving = signal(false);
  protected readonly showSuccess = signal(false);
  protected readonly lastAction = signal<'grant' | 'revoke'>('grant');

  protected readonly searchQuery = signal('');
  protected readonly selectedStudent = signal<Student | null>(null);
  protected readonly selectedLesson = signal<Lesson | null>(null);
  protected readonly validityDays = signal<number | null>(30);
  protected readonly grantNote = signal('');

  protected readonly skeletonCards = [1, 2, 3, 4, 5, 6];

  constructor() {
    // Pre-selects the student from ?student=<id> once the list has loaded.
    effect(() => {
      const id = this.student();
      const list = this.students();
      if (!id || this.loading() || !list.length) return;
      untracked(() => {
        if (this.preselectedId === id) return;
        const found = list.find((s) => String(s.id) === String(id));
        if (found) {
          this.preselectedId = id;
          this.selectStudent(found);
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      this.loadSub?.unsubscribe();
      this.enrolledSub?.unsubscribe();
    });
  }

  public ngOnInit() {
    this.load();
  }

  protected retry() {
    this.load();
  }

  private load() {
    this.loadSub?.unsubscribe();
    this.preselectedId = null;
    this.resetSelection();
    this.students.set([]);
    this.lessons.set([]);
    this.failed.set(false);
    this.loading.set(true);

    this.loadSub = forkJoin({
      students: this.service.getStudents(),
      lessons: this.service.getAllLessons(),
    }).subscribe({
      next: ({ students, lessons }) => {
        this.students.set(students);
        this.lessons.set(lessons);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  // ── Derived state ──────────────────────────────────────────────────────────

  protected readonly searchResults = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return [];
    return this.students().filter(
      (s) => (s.name ?? '').toLowerCase().includes(q) || (s.phone ?? '').includes(q),
    );
  });

  /** What submitting would do, derived from live enrollment state. */
  protected readonly mode = computed<'grant' | 'revoke' | null>(() => {
    const l = this.selectedLesson();
    if (!l) return null;
    return this.enrolledLessonIds().has(l.id) ? 'revoke' : 'grant';
  });

  protected readonly lessonsLocked = computed(
    () => !this.selectedStudent() || this.enrolledLoading(),
  );
  protected readonly settingsLocked = computed(() => !this.selectedLesson());

  protected readonly daysValid = computed(() => {
    const d = this.validityDays();
    return d !== null && Number.isInteger(d) && d >= 1 && d <= 365;
  });
  protected readonly showDaysError = computed(() => this.mode() === 'grant' && !this.daysValid());

  protected readonly canSubmit = computed(
    () =>
      !!this.selectedStudent() &&
      !!this.mode() &&
      !this.saving() &&
      !this.enrolledLoading() &&
      (this.mode() === 'revoke' || this.daysValid()),
  );

  protected readonly summary = computed(() => {
    const s = this.selectedStudent();
    const l = this.selectedLesson();
    const mode = this.mode();
    const name = s?.name ?? '';
    if (!s) return { key: `${K}.SUMMARY.EMPTY`, params: {} as Record<string, string> };
    if (!l || !mode) return { key: `${K}.SUMMARY.PICK_LESSON`, params: { name } };
    return {
      key: mode === 'revoke' ? `${K}.SUMMARY.REVOKE` : `${K}.SUMMARY.GRANT`,
      params: { lesson: l.title, name },
    };
  });

  protected readonly metaKey = computed(() => {
    const mode = this.mode();
    if (!mode) return null;
    return mode === 'revoke' ? `${K}.SUMMARY.META_REVOKE` : `${K}.SUMMARY.META_GRANT`;
  });

  // ── Student ────────────────────────────────────────────────────────────────

  protected onSearch(value: string | undefined) {
    this.searchQuery.set(value ?? '');
  }

  protected selectStudent(s: Student) {
    this.selectedStudent.set(s);
    this.selectedLesson.set(null);
    this.searchQuery.set('');
    this.enrolledLessonIds.set(new Set());
    this.enrolledSub?.unsubscribe();
    this.enrolledLoading.set(true);

    this.enrolledSub = this.service.getStudentLessons(s.id).subscribe({
      next: (lessons) => {
        this.enrolledLessonIds.set(new Set(lessons.map((l) => l.id)));
        this.enrolledLoading.set(false);
      },
      error: () => {
        // Without the real enrollment state a grant/revoke could hit the wrong action.
        this.resetSelection();
        toast.error(this.translate.instant(`${K}.TOAST.ENROLLED_FAILED`));
      },
    });
  }

  protected clearStudent() {
    this.resetSelection();
  }

  private resetSelection() {
    this.enrolledSub?.unsubscribe();
    this.selectedStudent.set(null);
    this.selectedLesson.set(null);
    this.enrolledLessonIds.set(new Set());
    this.enrolledLoading.set(false);
    this.searchQuery.set('');
  }

  // ── Lesson + settings ──────────────────────────────────────────────────────

  protected selectLesson(l: Lesson) {
    this.selectedLesson.set(l);
  }

  protected onDays(value: number | null) {
    this.validityDays.set(value);
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  protected submit() {
    const student = this.selectedStudent();
    const lesson = this.selectedLesson();
    if (!student || !lesson || !this.canSubmit()) return;

    const revoking = this.mode() === 'revoke';
    const request$ = revoking
      ? this.service.revokeLessonAccess(student.id, lesson.id)
      : this.service.grantLesson({
          studentId: student.id,
          lessonId: lesson.id,
          validityDays: this.validityDays()!,
          note: this.grantNote().trim() || undefined,
        } satisfies GrantLessonRequest);

    this.saving.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.enrolledLessonIds.update((ids) => {
          const next = new Set(ids);
          if (revoking) next.delete(lesson.id);
          else next.add(lesson.id);
          return next;
        });
        this.lastAction.set(revoking ? 'revoke' : 'grant');
        this.saving.set(false);
        this.showSuccess.set(true);
      },
      error: () => {
        this.saving.set(false);
        toast.error(
          this.translate.instant(revoking ? `${K}.TOAST.REVOKE_FAILED` : `${K}.TOAST.GRANT_FAILED`),
        );
      },
    });
  }

  protected reset() {
    this.resetSelection();
    this.showSuccess.set(false);
    this.saving.set(false);
    this.validityDays.set(30);
    this.grantNote.set('');
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  protected getInitials(name: string | undefined): string {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.length >= 2 ? parts[0][0] + parts[1][0] : parts[0][0];
  }

  protected chaptersKey(n: string): string {
    return Number(n) === 1 ? `${K}.LESSONS.CHAPTERS_ONE` : `${K}.LESSONS.CHAPTERS_MANY`;
  }

  protected delay(i: number): number {
    return Math.min(i, 10) * 0.03;
  }
}