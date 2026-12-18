import { Component, LOCALE_ID, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideActivity,
  lucideEye,
  lucideInbox,
  lucidePencil,
  lucidePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { ActivityAction, ActivityItem } from '../../../models/assistant-dashboard.model';

interface ActivityStyle {
  icon: string;
  tone: string;
}

const ACTION_STYLES: Record<ActivityAction, ActivityStyle> = {
  INSERT: { icon: 'lucidePlus', tone: 'bg-mint/15 text-mint' },
  UPDATE: { icon: 'lucidePencil', tone: 'bg-primary/15 text-primary-light' },
  DELETE: { icon: 'lucideTrash2', tone: 'bg-coral/15 text-coral' },
  SELECT: { icon: 'lucideEye', tone: 'bg-star/15 text-star' },
  OTHER: { icon: 'lucideActivity', tone: 'bg-surface-subtle text-muted' },
};

@Component({
  selector: 'app-activity-feed',
  imports: [RouterLink, NgIcon, NgmMotionDirective, TranslatePipe],
  templateUrl: './activity-feed-component.html',
  viewProviders: [
    provideIcons({ lucidePlus, lucidePencil, lucideTrash2, lucideEye, lucideActivity, lucideInbox }),
  ],
})
export class ActivityFeedComponent {
  readonly activities = input<ActivityItem[]>([]);

  private readonly rtf = new Intl.RelativeTimeFormat(inject(LOCALE_ID), {
    numeric: 'auto',
    style: 'narrow',
  });

  protected styleOf(action: ActivityAction): ActivityStyle {
    return ACTION_STYLES[action];
  }

  protected timeAgo(date: Date): string {
    const mins = Math.round((date.getTime() - Date.now()) / 60_000);
    if (Math.abs(mins) < 1) return this.rtf.format(0, 'second');
    if (Math.abs(mins) < 60) return this.rtf.format(mins, 'minute');
    const hours = Math.round(mins / 60);
    if (Math.abs(hours) < 24) return this.rtf.format(hours, 'hour');
    return this.rtf.format(Math.round(hours / 24), 'day');
  }
}