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
import {
  bootstrapArrowRight,
  bootstrapCheckLg,
  bootstrapDashLg,
  bootstrapExclamationTriangle,
  bootstrapInbox,
  bootstrapPlusLg,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { Subscription, forkJoin } from 'rxjs';
import {
  SelectComponent,
  SelectOption,
} from '../../../../../shared/components/select/select';
import { AcademicYear, Lesson } from '../../../models/teacher-codes.module';
import { CodesService } from '../services/codes.service';

const K = 'TEACHER.CODES_GENERATE';

@Component({
  selector: 'app-generate-codes',
  imports: [
    FormsModule,
    RouterLink,
    DecimalPipe,
    NgmMotionDirective,
    SelectComponent,
    TranslatePipe,
    NgIcon,
  ],
  templateUrl: './generate-codes.html',
  viewProviders: [
    provideIcons({
      bootstrapArrowRight,
      bootstrapCheckLg,
      bootstrapDashLg,
      bootstrapExclamationTriangle,
      bootstrapInbox,
      bootstrapPlusLg,
    }),
  ],
})
export class GenerateCodesComponent implements OnInit {
  private readonly codesService = inject(CodesService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSub?: Subscription;
  private queryApplied = false;

  // Query params (?academicYearId=&lessonId=) bound via withComponentInputBinding()
  public readonly academicYearId = input<string | null>(null);
  public readonly lessonId = input<string | null>(null);

  protected readonly academicYears = signal<AcademicYear[]>([]);
  protected readonly lessons = signal<Lesson[]>([]);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly showSuccess = signal(false);

  protected readonly selectedYear = signal<string | null>(null);
  protected readonly selectedLesson = signal<string | null>(null);
  protected readonly count = signal<number | null>(10);
  protected readonly prefix = signal('');

  protected readonly generatedCodes = signal<string[]>([]);
  protected readonly successLesson = signal('');

  protected readonly skeletonFields = [1, 2, 3, 4];

  constructor() {
    // Applies the query params once the lists have loaded.
    effect(() => {
      const ay = this.academicYearId();
      const ls = this.lessonId();
      if (this.loading() || this.failed()) return;
      untracked(() => this.applyQuery(ay, ls));
    });

    this.destroyRef.onDestroy(() => this.loadSub?.unsubscribe());
  }

  public ngOnInit() {
    this.load();
  }

  protected retry() {
    this.load();
  }

  private load() {
    this.loadSub?.unsubscribe();
    this.queryApplied = false;
    this.failed.set(false);
    this.loading.set(true);

    this.loadSub = forkJoin({
      years: this.codesService.getAcademicYears(),
      lessons: this.codesService.getLessons(),
    }).subscribe({
      next: ({ years, lessons }) => {
        // The service falls back to mock data when the server is unreachable. Treat that as a failure.
        if (years.fromFallback || lessons.fromFallback) {
          this.failed.set(true);
          this.loading.set(false);
          return;
        }
        this.academicYears.set(years.data);
        this.lessons.set(lessons.data);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  private applyQuery(ay: string | null, ls: string | null) {
    if (this.queryApplied) return;
    this.queryApplied = true;

    const lesson = ls ? this.lessons().find((l) => String(l.id) === String(ls)) : undefined;
    const yearId = ay ?? (lesson ? String(lesson.academicYearId) : null);
    if (!yearId || !this.academicYears().some((y) => String(y.id) === String(yearId))) return;

    this.selectedYear.set(String(yearId));
    if (lesson && String(lesson.academicYearId) === String(yearId)) {
      this.selectedLesson.set(String(lesson.id));
    }
  }

  // ── Derived state ──────────────────────────────────────────────────────────

  protected readonly yearOptions = computed<SelectOption[]>(() =>
    this.academicYears().map((y) => ({ value: String(y.id), label: y.name })),
  );

  // Lessons for the chosen year, deduplicated by id.
  protected readonly lessonOptions = computed<SelectOption[]>(() => {
    const year = this.selectedYear();
    if (!year) return [];
    const seen = new Set<number>();
    return this.lessons()
      .filter((l) => l.academicYearId === Number(year))
      .filter((l) => {
        if (seen.has(l.id)) return false;
        seen.add(l.id);
        return true;
      })
      .map((l) => ({ value: String(l.id), label: l.name }));
  });

  protected readonly lessonPlaceholderKey = computed(() => {
    if (!this.selectedYear()) return `${K}.FIELDS.LESSON_PICK_YEAR`;
    return this.lessonOptions().length ? `${K}.FIELDS.LESSON_PLACEHOLDER` : `${K}.FIELDS.LESSON_NONE`;
  });

  protected readonly countValid = computed(() => {
    const c = this.count();
    return c !== null && Number.isInteger(c) && c >= 1 && c <= 100;
  });

  protected readonly prefixValid = computed(() => {
    const p = this.prefix().trim();
    return p === '' || /^[A-Za-z]{3,6}$/.test(p);
  });

  protected readonly formValid = computed(
    () => !!this.selectedYear() && !!this.selectedLesson() && this.countValid() && this.prefixValid(),
  );

  protected readonly showYearError = computed(() => this.submitted() && !this.selectedYear());
  protected readonly showLessonError = computed(
    () => this.submitted() && !!this.selectedYear() && !this.selectedLesson(),
  );
  protected readonly showCountError = computed(() => this.submitted() && !this.countValid());
  protected readonly showPrefixError = computed(() => this.submitted() && !this.prefixValid());

  // ── Inputs ─────────────────────────────────────────────────────────────────

  protected onYear(value: string | null) {
    this.selectedYear.set(value);
    this.selectedLesson.set(null);
  }

  protected onLesson(value: string | null) {
    this.selectedLesson.set(value);
  }

  protected onCount(event: Event) {
    const raw = (event.target as HTMLInputElement).value;
    this.count.set(raw === '' ? null : Number(raw));
  }

  protected onCountBlur() {
    const c = this.count();
    if (c === null || Number.isNaN(c)) return;
    this.count.set(Math.min(100, Math.max(1, Math.round(c))));
  }

  protected increment() {
    this.count.set(Math.min(100, (this.count() ?? 0) + 1));
  }

  protected decrement() {
    this.count.set(Math.max(1, (this.count() ?? 2) - 1));
  }

  protected onPrefix(event: Event) {
    const el = event.target as HTMLInputElement;
    const clean = el.value.replace(/[^A-Za-z]/g, '').toUpperCase();
    if (clean !== el.value) el.value = clean;
    this.prefix.set(clean);
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  protected submit() {
    if (this.saving()) return;
    this.submitted.set(true);
    if (!this.formValid()) return;

    const lessonId = Number(this.selectedLesson());
    const lessonName =
      this.lessons().find((l) => l.id === lessonId)?.name ?? '';

    this.saving.set(true);
    this.codesService
      .createBatch({
        academicYearId: Number(this.selectedYear()),
        lessonId,
        count: this.count()!,
        prefix: this.prefix().trim().toUpperCase() || undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.saving.set(false);
          // A fallback response carries fake codes, so it is never shown as a success.
          if (res.fromFallback) {
            toast.error(this.translate.instant(`${K}.TOAST.CREATE_FAILED`));
            return;
          }
          this.generatedCodes.set(res.data.codes);
          this.successLesson.set(lessonName);
          this.showSuccess.set(true);
        },
        error: () => {
          this.saving.set(false);
          toast.error(this.translate.instant(`${K}.TOAST.CREATE_FAILED`));
        },
      });
  }

  protected reset() {
    this.selectedLesson.set(null);
    this.count.set(10);
    this.prefix.set('');
    this.submitted.set(false);
    this.generatedCodes.set([]);
    this.showSuccess.set(false);
  }
}