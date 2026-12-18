import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Component, HostListener, input, output } from '@angular/core';
import { bootstrapExclamationTriangle, bootstrapTrash } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AssistantLessonDto } from '../../../models/assistant-lesson.model';
import { NgmMotionDirective } from '@scripttype/ng-motion';

@Component({
  selector: 'app-delete-lesson-modal',
  imports: [NgIcon, TranslatePipe, CdkTrapFocus, NgmMotionDirective],
  viewProviders: [provideIcons({ bootstrapExclamationTriangle, bootstrapTrash })],
  templateUrl: './delete-lesson-modal.component.html',
})
export class DeleteLessonModalComponent {
  public readonly lesson = input<AssistantLessonDto | null>(null);
  public readonly busy = input(false);
  public readonly cancel = output<void>();
  public readonly confirm = output<void>();

  protected readonly spring = { type: 'spring', stiffness: 300, damping: 28 } as const;

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.lesson() && !this.busy()) this.cancel.emit();
  }
}