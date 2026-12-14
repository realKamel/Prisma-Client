import { Component, model } from '@angular/core';
import {
  bootstrapBarChart,
  bootstrapBook,
  bootstrapClipboardCheck,
  bootstrapGrid3x3Gap,
  bootstrapPeople,
} from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { FilterKey } from '../../../models/log.model';

const CHIPS: { key: FilterKey; icon: string }[] = [
  { key: 'all', icon: 'bootstrapGrid3x3Gap' },
  { key: 'enrollments', icon: 'bootstrapPeople' },
  { key: 'content', icon: 'bootstrapBook' },
  { key: 'evaluation', icon: 'bootstrapClipboardCheck' },
  { key: 'reports', icon: 'bootstrapBarChart' },
];

@Component({
  selector: 'app-filter-chips',
  imports: [NgIcon, TranslatePipe, NgmMotionDirective],
  templateUrl: './filter-chips.component.html',
  viewProviders: [
    provideIcons({
      bootstrapGrid3x3Gap,
      bootstrapPeople,
      bootstrapBook,
      bootstrapClipboardCheck,
      bootstrapBarChart,
    }),
  ],
})
export class FilterChipsComponent {
  public readonly activeFilter = model<FilterKey>('all');

  protected readonly chips = CHIPS;

  protected select(key: FilterKey): void {
    this.activeFilter.set(key);
  }
}