import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { RoleFilter } from '../../../models/activity-log.model';
import { ChipDef } from '../../../models/activity-ui.model';

const CHIPS: ChipDef[] = [
  { id: 'all', label: 'ACTIVITY_LOG_PAGE.CHIPS.ALL' },
  { id: 'teacher', label: 'ACTIVITY_LOG_PAGE.CHIPS.TEACHER' },
  { id: 'assistant', label: 'ACTIVITY_LOG_PAGE.CHIPS.ASSISTANT' },
  { id: 'student', label: 'ACTIVITY_LOG_PAGE.CHIPS.STUDENT' },
  { id: 'admin', label: 'ACTIVITY_LOG_PAGE.CHIPS.ADMIN' },
  { id: 'system', label: 'ACTIVITY_LOG_PAGE.CHIPS.SYSTEM' },
];

@Component({
  selector: 'app-filter-chips',
  imports: [DecimalPipe, NgmMotionDirective, TranslatePipe],
  templateUrl: './filter-chips.component.html',
})
export class FilterChipsComponent {
  public readonly activeFilter = input<RoleFilter>('all');
  public readonly counts = input<Record<Exclude<RoleFilter, 'guest'>, number>>({
    all: 0,
    teacher: 0,
    assistant: 0,
    student: 0,
    admin: 0,
    system: 0,
  });
  public readonly loading = input(false);
  public readonly filterChange = output<RoleFilter>();

  protected readonly chips = CHIPS;

  protected getCount(id: RoleFilter): number {
    return id === 'guest' ? 0 : (this.counts()[id] ?? 0);
  }

  protected select(id: RoleFilter): void {
    this.filterChange.emit(id);
  }
}