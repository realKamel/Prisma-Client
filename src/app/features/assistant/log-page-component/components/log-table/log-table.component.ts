import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import {
  bootstrapClock,
  bootstrapPencil,
  bootstrapPlusCircle,
  bootstrapTrash,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { RelativeTimePipe } from '../../../../../shared/pipes/relative-time/relative-time.pipe';
import { LogEntry } from '../../../models/log.model';

const ACTION_META: Record<string, { icon: string; pill: string }> = {
  CREATE: { icon: 'bootstrapPlusCircle', pill: 'bg-mint/15 text-mint' },
  UPDATE: { icon: 'bootstrapPencil', pill: 'bg-primary/15 text-primary-light' },
  DELETE: { icon: 'bootstrapTrash', pill: 'bg-coral/15 text-coral' },
};

const ENTITY_KEYS: Record<string, string> = {
  Student: 'STUDENT',
  RedeemCode: 'REDEEM_CODE',
  Lesson: 'LESSON',
  Assignment: 'ASSIGNMENT',
  Quiz: 'QUIZ',
  QuizAttempt: 'QUIZ_ATTEMPT',
  AssignmentSubmission: 'ASSIGNMENT_SUBMISSION',
  Report: 'REPORT',
};

interface LogRow extends LogEntry {
  actionIcon: string;
  actionPill: string;
  actionKey: string | null;
  entityKey: string | null;
}

@Component({
  selector: 'app-log-table',
  imports: [DatePipe, NgIcon, TranslatePipe, NgmMotionDirective, RelativeTimePipe],
  templateUrl: './log-table.component.html',
  viewProviders: [
    provideIcons({ bootstrapPlusCircle, bootstrapPencil, bootstrapTrash, bootstrapClock }),
  ],
})
export class LogTableComponent {
  public readonly logs = input<LogEntry[]>([]);

  protected readonly spring = { type: 'spring', stiffness: 260, damping: 24 } as const;

  protected readonly rows = computed<LogRow[]>(() =>
    this.logs().map((log) => {
      const action = log.action ? log.action.toUpperCase() : null;
      const meta = action ? ACTION_META[action] : undefined;
      const entity = ENTITY_KEYS[log.entity];
      return {
        ...log,
        actionIcon: meta?.icon ?? 'bootstrapPencil',
        actionPill: meta?.pill ?? 'bg-surface-subtle text-muted',
        actionKey: meta ? `ASSISTANT.LOGS.ACTION.${action}` : null,
        entityKey: entity ? `ASSISTANT.LOGS.ENTITY.${entity}` : null,
      };
    }),
  );

  protected cardTransition(index: number) {
    return { ...this.spring, delay: Math.min(index, 8) * 0.04 };
  }
}