import { Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';

@Component({
  selector: 'app-log-page-header',
  imports: [TranslatePipe, NgmMotionDirective],
  templateUrl: './log-page-header.component.html',
})
export class LogPageHeaderComponent {}