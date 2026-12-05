import { CurrencyPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { bootstrapLightningCharge } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LessonResponse } from '../../../../../../../domain/lessons/models/lesson.model';
import { LessonService } from '../../../../../../../domain/lessons/services/lesson.service';
import { DurationPipe } from '../../../../../../../shared/pipes/duration/duration-pipe';

const LESSON_ID_PARAM = 'id';

/**
 * Lesson summary card. Works on any page under /lessons/:id/...
 * The id comes from the route; pass `id` only to override it.
 * Emits the verified lesson so the host page never reads a stale one.
 */
@Component({
  selector: 'app-lesson-context',
  imports: [NgIcon, CurrencyPipe, DurationPipe, TranslatePipe],
  templateUrl: './lesson-context-component.html',
  viewProviders: [provideIcons({ bootstrapLightningCharge })],
})
export class LessonContextComponent {
  private readonly lessonService = inject(LessonService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  public readonly id = input<string | number | null>(null);
  public readonly lessonLoaded = output<LessonResponse>();
  public readonly loadFailed = output<boolean>();

  private readonly routeLessonId =
    this.route.snapshot.pathFromRoot
      .map((snapshot) => snapshot.paramMap.get(LESSON_ID_PARAM))
      .filter((value): value is string => !!value)
      .at(-1) ?? null;

  private readonly lessonId = computed(() => this.id() ?? this.routeLessonId);

  protected readonly failed = signal(false);

  /** The current lesson, only if it is the one this page is about. */
  protected readonly lesson = computed(() => {
    const current = this.lessonService.currentLesson();
    const id = this.lessonId();
    return current && (id === null || String(current.id) === String(id)) ? current : null;
  });

  constructor() {
    effect(() => {
      this.lessonId();
      untracked(() => this.load());
    });

    effect(() => {
      const lesson = this.lesson();
      if (lesson) untracked(() => this.lessonLoaded.emit(lesson));
    });

    effect(() => {
      const failed = this.failed();
      untracked(() => this.loadFailed.emit(failed));
    });
  }

  protected retry(): void {
    this.load();
  }

  private load(): void {
    this.failed.set(false);

    if (!this.lessonService.currentLesson()) this.lessonService.restoreFromSession();
    if (this.lesson()) return;

    const id = this.lessonId();
    if (id === null) {
      this.failed.set(true);
      return;
    }

    this.lessonService
      .getLessonDetails(String(id))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => this.failed.set(true) });
  }
}