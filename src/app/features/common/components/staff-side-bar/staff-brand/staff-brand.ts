import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

/** Logo + brand name for the sidebar and the phone bar. */
@Component({
  selector: 'app-staff-brand',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './staff-brand.html',
  host: { class: 'flex min-w-0 items-center' },
})
export class StaffBrand {
  /** Icons-only rail: show just the logo. */
  readonly compact = input(false);
}