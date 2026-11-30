import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bootstrapArrowRight, bootstrapClock } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { LessonPublishStateService } from '../../../../domain/lessons/services/lesson-publish-state.service';
import { LessonStatusOverviewComponent } from './components/lesson-status-overview/lesson-status-overview';

// Overall status of one lesson: what was uploaded, what is still missing and which videos are
// waiting for Bunny to finish processing. It reads the last state the wizard recorded for the
// lesson, so it works without an extra round-trip while the status endpoints are still pending.

@Component({
  selector: 'app-lesson-status-page',
  imports: [RouterLink, DatePipe, NgIcon, NgmMotionDirective, LessonStatusOverviewComponent],
  templateUrl: './lesson-status-page.html',
  viewProviders: [provideIcons({ bootstrapArrowRight, bootstrapClock })],
})
export class LessonStatusPageComponent {
  // Bound from the `:lessonId` route parameter.
  public readonly lessonId = input.required<string>();

  private readonly publishState = inject(LessonPublishStateService);

  protected readonly snapshot = computed(() => this.publishState.get(this.lessonId()));
}
