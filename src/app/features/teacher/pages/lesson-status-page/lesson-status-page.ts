import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bootstrapArrowRight, bootstrapClock } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { toast } from 'ngx-sonner';
import { firstValueFrom } from 'rxjs';
import { isLessonReadyToPublish } from '../../../../domain/lessons/models/lesson-publish-status.model';
import { LessonPublishStateService } from '../../../../domain/lessons/services/lesson-publish-state.service';
import { LessonService } from '../../../../domain/lessons/services/lesson.service';
import { SubmitButtonComponent } from '../../../../shared/components/submit-button/submit-button.component';
import { describeError } from '../../../../utils/http-error';
import { LessonStatusOverviewComponent } from './components/lesson-status-overview/lesson-status-overview';

// Overall status of one lesson: what was uploaded, what is still missing and which videos are
// waiting for Bunny to finish processing. It reads the last state the wizard recorded for the
// lesson and offers the manual publish fallback for a lesson saved as a draft.

@Component({
  selector: 'app-lesson-status-page',
  imports: [
    RouterLink,
    DatePipe,
    NgIcon,
    NgmMotionDirective,
    LessonStatusOverviewComponent,
    SubmitButtonComponent,
  ],
  templateUrl: './lesson-status-page.html',
  viewProviders: [provideIcons({ bootstrapArrowRight, bootstrapClock })],
})
export class LessonStatusPageComponent {
  // Bound from the `:lessonId` route parameter.
  public readonly lessonId = input.required<string>();

  private readonly publishState = inject(LessonPublishStateService);
  private readonly lessonService = inject(LessonService);

  protected readonly snapshot = computed(() => this.publishState.get(this.lessonId()));
  protected readonly publishing = signal(false);
  /** Every file was uploaded from this device; the API still has to finish processing it. */
  protected readonly ready = computed(() => {
    const snapshot = this.snapshot();
    return snapshot ? isLessonReadyToPublish(snapshot) : false;
  });
  protected readonly published = computed(() => Boolean(this.snapshot()?.save?.publishedAt));
  protected readonly canPublish = computed(() => this.ready() && !this.published());

  /**
   * Manual publish fallback for a lesson saved as a draft. The API refuses it until every video,
   * the assignment and every material finished processing, so that rejection is reported clearly.
   */
  protected async publishLesson(): Promise<void> {
    if (this.publishing() || !this.canPublish()) return;

    this.publishing.set(true);

    try {
      await firstValueFrom(this.lessonService.publishLesson(this.lessonId()));
      this.markPublished();
      toast.success('تم نشر الدرس.');
    } catch (error) {
      toast.error(this.describePublishError(error));
    } finally {
      this.publishing.set(false);
    }
  }

  private markPublished(): void {
    const snapshot = this.snapshot();
    if (!snapshot) return;

    const now = new Date().toISOString();

    this.publishState.save({
      ...snapshot,
      save: {
        autoPublish: snapshot.save?.autoPublish ?? false,
        savedAt: snapshot.save?.savedAt ?? now,
        publishedAt: now,
      },
      updatedAt: now,
    });
  }

  private describePublishError(error: unknown): string {
    const detail = describeError(error);

    return detail.includes('must be ready')
      ? 'لا يمكن النشر بعد: ما زالت معالجة بعض الملفات أو الفيديوهات جارية. أعد المحاولة بعد اكتمالها.'
      : `تعذّر نشر الدرس: ${detail}`;
  }
}
