import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { bootstrapPcDisplay } from '@ng-icons/bootstrap-icons';
import {
  bootstrapExclamationTriangle,
  bootstrapEyeFill,
  bootstrapInbox,
  bootstrapPencilFill,
  bootstrapPlusCircleFill,
  bootstrapSearch,
  bootstrapTrashFill,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideUserCog, lucideUsersRound } from '@ng-icons/lucide';
import { phosphorStudentBold } from '@ng-icons/phosphor-icons/bold';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { AppRole } from '../../../../../core/types/app-role';
import { ActivityEvent, EventActionType, EventStatus } from '../../../models/activity-log.model';
import { ActionIconConfig, RoleMeta, StatusMeta } from '../../../models/activity-ui.model';
import { InitialsPipe } from '../pipes/initials.pipe';
import { RoleMetaPipe } from '../pipes/role-meta.pipe';
import { StatusMetaPipe } from '../pipes/status-meta.pipe';

const ACTION_ICONS: Record<EventActionType, ActionIconConfig> = {
  insert: { icon: 'bootstrapPlusCircleFill', bgClass: 'bg-mint/10', colorClass: 'text-mint' },
  update: { icon: 'bootstrapPencilFill', bgClass: 'bg-star/10', colorClass: 'text-star' },
  delete: { icon: 'bootstrapTrashFill', bgClass: 'bg-coral/10', colorClass: 'text-coral' },
  select: { icon: 'bootstrapEyeFill', bgClass: 'bg-primary/10', colorClass: 'text-primary-light' },
};

@Component({
  selector: 'app-log-table',
  imports: [NgIcon, NgmMotionDirective, DatePipe, TranslatePipe],
  templateUrl: './log-table.component.html',
  viewProviders: [
    provideIcons({
      // action icons
      bootstrapPlusCircleFill,
      bootstrapPencilFill,
      bootstrapTrashFill,
      bootstrapEyeFill,
      // state icons
      bootstrapSearch,
      bootstrapInbox,
      bootstrapExclamationTriangle,
      // role avatar icons
      bootstrapPcDisplay,
      lucideUserCog,
      lucideUsersRound,
      phosphorStudentBold,
    }),
  ],
})
export class LogTableComponent {
  public readonly events = input<ActivityEvent[]>([]);
  public readonly loading = input(false);
  public readonly failed = input(false);
  /** True when a role filter or search query is active (changes the empty message). */
  public readonly filtered = input(false);

  public readonly retry = output<void>();

  protected readonly skeletonRows = Array.from({ length: 8 }, (_, i) => i);

  private readonly roleMetaPipe = new RoleMetaPipe();
  private readonly statusMetaPipe = new StatusMetaPipe();
  private readonly initialsPipe = new InitialsPipe();

  protected roleMeta(role: AppRole): RoleMeta {
    return this.roleMetaPipe.transform(role);
  }

  protected statusMeta(status: EventStatus): StatusMeta {
    return this.statusMetaPipe.transform(status);
  }

  protected initials(name: string): string {
    return this.initialsPipe.transform(name);
  }

  protected actionIcon(actionType: EventActionType): ActionIconConfig {
    return ACTION_ICONS[actionType] ?? ACTION_ICONS.select;
  }

  protected trackEvent(ev: ActivityEvent): string {
    return `${ev.time}-${ev.user}-${ev.action}`;
  }
}