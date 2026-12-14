import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-delete-exam',
  imports: [TranslatePipe],
  templateUrl: './delete-exam.html',
})
export class DeleteExamComponent {
  public readonly show = input(false);
  public readonly examTitle = input('');
  public readonly cancel = output<void>();
  public readonly confirm = output<void>();
}
