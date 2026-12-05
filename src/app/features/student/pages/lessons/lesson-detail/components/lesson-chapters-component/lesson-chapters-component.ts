import { Component, computed, input } from '@angular/core';
import { bootstrapLockFill } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Chapter } from '../../../../../../../domain/lessons/models/lesson.model';
import { DurationPipe } from '../../../../../../../shared/pipes/duration/duration-pipe';

@Component({
  selector: 'app-lesson-chapters',
  imports: [NgIcon, DurationPipe, TranslatePipe],
  templateUrl: './lesson-chapters-component.html',
  viewProviders: [
    provideIcons({
      bootstrapLockFill,
    }),
  ],
})
export class LessonChaptersComponent {
  public readonly chapters = input.required<Chapter[]>();

  protected readonly duration = computed(() => {
    return this.chapters().reduce((sum, item) => sum + item.duration.seconds, 0);
  });
}