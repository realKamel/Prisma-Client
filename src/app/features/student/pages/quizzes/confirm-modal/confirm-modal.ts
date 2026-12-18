import { Component, output, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';

@Component({
  selector: 'app-confirm-modal',
  imports: [NgmMotionDirective, TranslatePipe],
  templateUrl: './confirm-modal.html',
})
export class ConfirmModal {
  readonly visible = input(false);
  readonly title = input('STUDENT.QUIZZES.DETAIL.CONFIRM_MODAL.TITLE');
  readonly message = input('STUDENT.QUIZZES.DETAIL.CONFIRM_MODAL.MESSAGE');

  readonly confirm = output<void>();
  readonly dismiss = output<void>();

    closeModal(): void {
    this.dismiss.emit();
  }


  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }
}
