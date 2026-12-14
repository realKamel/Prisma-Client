import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LessonStatus } from '../../../../teacher/models/Teacherlesson.model';

@Component({
  selector: 'app-lesson-status-badge',
  imports: [TranslatePipe],
  templateUrl: './lesson-status-badge.component.html',
})
export class LessonStatusBadgeComponent {
  public readonly status = input.required<LessonStatus>();

  protected readonly labelKey = computed(() => {
    switch (this.status()) {
      case 'active':
        return 'ASSISTANT.LESSONS.STATUS.ACTIVE';
      case 'drafted':
        return 'ASSISTANT.LESSONS.STATUS.DRAFTED';
      case 'hidden':
        return 'ASSISTANT.LESSONS.STATUS.HIDDEN';
    }
  });

  protected readonly colorClasses = computed(() => {
    switch (this.status()) {
      case 'active':
        return 'bg-mint/15 text-mint';
      case 'drafted':
        return 'bg-star/15 text-star';
      case 'hidden':
        return 'bg-primary-light/15 text-primary-light';
    }
  });
}