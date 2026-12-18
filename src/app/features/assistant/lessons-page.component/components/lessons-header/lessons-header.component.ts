import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bootstrapBook, bootstrapCloudUpload, bootstrapPlusLg } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-lessons-header',
  imports: [DecimalPipe, NgIcon, RouterLink, TranslatePipe, NgmMotionDirective],
  viewProviders: [provideIcons({ bootstrapBook, bootstrapCloudUpload, bootstrapPlusLg })],
  templateUrl: './lessons-header.component.html',
})
export class LessonsHeaderComponent {
  public readonly total = input.required<number>();
  public readonly activeCount = input.required<number>();
  public readonly draftedCount = input.required<number>();
  public readonly hiddenCount = input.required<number>();
  public readonly showStats = input(false);

  protected readonly spring = { type: 'spring', stiffness: 260, damping: 24 } as const;

  protected readonly stats = computed(() => [
    { key: 'TOTAL', value: this.total(), color: 'text-ink' },
    { key: 'ACTIVE', value: this.activeCount(), color: 'text-mint' },
    { key: 'DRAFTED', value: this.draftedCount(), color: 'text-star' },
    { key: 'HIDDEN', value: this.hiddenCount(), color: 'text-primary-light' },
  ]);
}