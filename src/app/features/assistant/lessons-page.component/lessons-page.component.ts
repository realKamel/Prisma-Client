import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  bootstrapExclamationTriangle,
  bootstrapInbox,
  bootstrapPlusLg,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { toast } from 'ngx-sonner';
import { finalize } from 'rxjs';
import { SearchInputComponent } from '../../../shared/components/search-input/search-input.component';
import { AssistantLessonDto } from '../models/assistant-lesson.model';
import { DeleteLessonModalComponent } from './components/delete-lesson-modal/delete-lesson-modal.component';
import { LessonsHeaderComponent } from './components/lessons-header/lessons-header.component';
import { LessonsTableComponent } from './components/lessons-table/lessons-table.component';
import { AssistantLessonsService } from './services/assistant-lesson.service';

@Component({
  selector: 'app-lessons-page',
  imports: [
    NgIcon,
    RouterLink,
    TranslatePipe,
    NgmMotionDirective,
    SearchInputComponent,
    LessonsHeaderComponent,
    LessonsTableComponent,
    DeleteLessonModalComponent,
  ],
  viewProviders: [provideIcons({ bootstrapExclamationTriangle, bootstrapInbox, bootstrapPlusLg })],
  templateUrl: './lessons-page.component.html',
})
export class LessonsPageComponent implements OnInit {
  private readonly lessonsService = inject(AssistantLessonsService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly lessons = this.lessonsService.lessons;

  protected readonly spring = { type: 'spring', stiffness: 260, damping: 24 } as const;
  protected readonly skeletonRows = [0, 1, 2, 3];

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly deleteTarget = signal<AssistantLessonDto | null>(null);
  protected readonly deleting = signal(false);

  protected readonly filteredLessons = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const all = this.lessons();
    if (!query) return all;
    return all.filter((lesson) => lesson.title.toLowerCase().includes(query));
  });

  protected readonly totalCount = computed(() => this.lessons().length);
  protected readonly activeCount = computed(
    () => this.lessons().filter((l) => l.status === 'active').length,
  );
  protected readonly draftedCount = computed(
    () => this.lessons().filter((l) => l.status === 'drafted').length,
  );
  protected readonly hiddenCount = computed(
    () => this.lessons().filter((l) => l.status === 'hidden').length,
  );

  public ngOnInit(): void {
    this.loadLessons();
  }

  protected loadLessons(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.lessonsService
      .loadAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.loading.set(false),
        complete: () => this.loading.set(false),
        error: () => {
          this.loadError.set(true);
          this.loading.set(false);
        },
      });
  }

  protected onRequestDelete(lesson: AssistantLessonDto): void {
    this.deleteTarget.set(lesson);
  }

  protected onCancelDelete(): void {
    if (this.deleting()) return;
    this.deleteTarget.set(null);
  }

  protected onConfirmDelete(): void {
    const lesson = this.deleteTarget();
    if (!lesson || this.deleting()) return;

    this.deleting.set(true);
    this.lessonsService
      .deleteLesson(lesson.id)
      .pipe(
        finalize(() => this.deleting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.deleteTarget.set(null);
          toast.success(
            this.translate.instant('ASSISTANT.LESSONS.TOAST.DELETED', { title: lesson.title }),
          );
        },
        error: () => {
          this.deleteTarget.set(null);
          toast.error(this.translate.instant('ASSISTANT.LESSONS.TOAST.DELETE_FAILED'));
        },
      });
  }
}