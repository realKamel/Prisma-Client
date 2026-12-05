import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-lesson-about',
  imports: [TranslatePipe],
  templateUrl: './lesson-about-component.html',
})
export class LessonAboutComponent {
  readonly text = input.required<string>();
}