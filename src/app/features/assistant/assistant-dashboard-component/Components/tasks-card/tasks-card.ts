import { Component, LOCALE_ID, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCheck,
  lucideChevronRight,
  lucideClipboardCheck,
  lucideClipboardList,
  lucideMessageCircle,
} from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { DashboardTask } from '../../../models/assistant-dashboard.model';

interface TaskStyle {
  icon: string;
  tone: string;
  route: string;
}

// Set these routes to your real pages.
const TASK_STYLES: Record<string, TaskStyle> = {
  assignments: { icon: 'lucideClipboardList', tone: 'bg-star/15 text-star', route: '/dashboard/grading/assignments' },
  quizzes: { icon: 'lucideClipboardCheck', tone: 'bg-mint/15 text-mint', route: '/dashboard/grading' },
  messages: { icon: 'lucideMessageCircle', tone: 'bg-primary/15 text-primary-light', route: '/dashboard/messages' },
};

@Component({
  selector: 'app-tasks-card',
  imports: [RouterLink, NgIcon, NgmMotionDirective, TranslatePipe],
  templateUrl: './tasks-card.html',
  viewProviders: [
    provideIcons({
      lucideCheck,
      lucideChevronRight,
      lucideClipboardCheck,
      lucideClipboardList,
      lucideMessageCircle,
    }),
  ],
})
export class TasksCardComponent {
  readonly tasks = input<DashboardTask[]>([]);

  protected readonly pending = computed(() =>
    this.tasks().filter((t) => t.count > 0 && t.id in TASK_STYLES),
  );

  private readonly nf = new Intl.NumberFormat(inject(LOCALE_ID));

  protected styleOf(id: string): TaskStyle {
    return TASK_STYLES[id];
  }

  protected fmt(n: number): string {
    return this.nf.format(n);
  }
}