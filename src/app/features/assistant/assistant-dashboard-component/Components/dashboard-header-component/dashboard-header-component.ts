import { Component, input } from '@angular/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-dashboard-header',
  imports: [NgmMotionDirective, TranslatePipe],
  templateUrl: './dashboard-header-component.html',
})
export class DashboardHeaderComponent {
  readonly name = input.required<string>();
  readonly supervisorName = input<string>();
}