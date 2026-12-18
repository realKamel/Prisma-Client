import { Component, computed, input } from '@angular/core';
import {
  bootstrapCheckCircleFill,
  bootstrapClock,
  bootstrapExclamationTriangleFill,
  bootstrapInfoCircle,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  LessonPublishSnapshot,
  LessonStatusItemState,
  buildLessonStatus,
  isLessonReadyToPublish,
} from '../../../../../../domain/lessons/models/lesson-publish-status.model';

/**
 * Overall status of a lesson: the readiness verdict plus the checklist behind it. Shared by the
 * wizard's last step and the lesson status page so both read from the same snapshot.
 */
@Component({
  selector: 'app-lesson-status-overview',
  imports: [NgIcon],
  templateUrl: './lesson-status-overview.html',
  viewProviders: [
    provideIcons({
      bootstrapCheckCircleFill,
      bootstrapClock,
      bootstrapExclamationTriangleFill,
      bootstrapInfoCircle,
    }),
  ],
})
export class LessonStatusOverviewComponent {
  public readonly snapshot = input.required<LessonPublishSnapshot>();

  protected readonly ready = computed(() => isLessonReadyToPublish(this.snapshot()));
  protected readonly groups = computed(() => buildLessonStatus(this.snapshot()));

  protected iconOf(state: LessonStatusItemState): string {
    switch (state) {
      case 'done':
        return 'bootstrapCheckCircleFill';
      case 'pending':
        return 'bootstrapClock';
      default:
        return 'bootstrapInfoCircle';
    }
  }

  protected iconClass(state: LessonStatusItemState): string {
    switch (state) {
      case 'done':
        return 'text-mint';
      case 'pending':
        return 'text-star';
      default:
        return 'text-muted';
    }
  }
}
