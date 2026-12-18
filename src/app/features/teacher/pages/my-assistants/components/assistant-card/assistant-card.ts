import { Component, computed, input, output } from '@angular/core';
import {
  bootstrapEnvelope,
  bootstrapPencilSquare,
  bootstrapTelephone,
  bootstrapTrash,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CreateOrUpdateAssistantCommandResponse, PolicyEnum } from '../../assistants.model';

export interface AssistantPermission {
  key: PolicyEnum;
  labelKey: string;
}

/** The permissions shown on the card and in the form. */
export const ASSISTANT_PERMISSIONS: AssistantPermission[] = [
  { key: PolicyEnum.CanManageContent, labelKey: 'TEACHER.ASSISTANTS.PERMISSIONS.MANAGE_CONTENT' },
  {
    key: PolicyEnum.CanEvaluateStudents,
    labelKey: 'TEACHER.ASSISTANTS.PERMISSIONS.EVALUATE_STUDENTS',
  },
  {
    key: PolicyEnum.CanManageEnrollments,
    labelKey: 'TEACHER.ASSISTANTS.PERMISSIONS.MANAGE_ENROLLMENTS',
  },
  { key: PolicyEnum.CanViewReports, labelKey: 'TEACHER.ASSISTANTS.PERMISSIONS.VIEW_REPORTS' },
];

@Component({
  selector: 'app-assistant-card',
  imports: [NgIcon, TranslatePipe],
  templateUrl: './assistant-card.html',
  viewProviders: [
    provideIcons({ bootstrapEnvelope, bootstrapPencilSquare, bootstrapTelephone, bootstrapTrash }),
  ],
})
export class AssistantCardComponent {
  public readonly assistantInfo = input.required<CreateOrUpdateAssistantCommandResponse>();
  public readonly isUpdating = input(false);
  public readonly updatingPolicy = input<PolicyEnum | null>(null);

  public readonly deleteRequest = output<void>();
  public readonly editRequest = output<void>();
  public readonly togglePermission = output<PolicyEnum>();

  protected readonly permissions = ASSISTANT_PERMISSIONS;

  protected readonly fullName = computed(() => {
    const a = this.assistantInfo();
    return `${a.firstName ?? ''} ${a.secondName ?? ''}`.trim();
  });

  protected readonly initials = computed(() => {
    const a = this.assistantInfo();
    const letters = `${a.firstName?.[0] ?? ''}${a.secondName?.[0] ?? ''}`.toUpperCase();
    return letters || '?';
  });

  protected hasPermission(key: PolicyEnum): boolean {
    return this.assistantInfo().policies?.includes(key) ?? false;
  }

  protected isPolicyUpdating(key: PolicyEnum): boolean {
    return this.isUpdating() && this.updatingPolicy() === key;
  }
}