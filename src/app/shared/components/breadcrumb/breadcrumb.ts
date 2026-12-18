import { Component, input } from '@angular/core';
import { bootstrapChevronRight } from '@ng-icons/bootstrap-icons';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

export interface BreadcrumbItem {
  /** Translation key. Takes priority over `label`. */
  labelKey?: string;
  /** Raw text for dynamic values such as a lesson title. */
  label?: string;
  /** Router link. Omit it for non-clickable items. The last item is never a link. */
  link?: string | readonly unknown[];
}

/**
 * Reusable breadcrumb trail. The last item is the current page.
 * Usage: <app-breadcrumb [items]="items" />
 */
@Component({
  selector: 'app-breadcrumb',
  imports: [RouterLink, NgIcon, TranslatePipe],
  templateUrl: './breadcrumb.html',
  viewProviders: [provideIcons({ bootstrapChevronRight })],
})
export class BreadcrumbComponent {
  public readonly items = input.required<readonly BreadcrumbItem[]>();
}