import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-delete-exam',
  templateUrl: './delete-exam.html',
})
export class DeleteExamComponent {
  public readonly show = input(false);
  public readonly examTitle = input('');
  public readonly cancel = output<void>();
  public readonly confirm = output<void>();
}
