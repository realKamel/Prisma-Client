import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * Guest call to action: a single Login pill. Registration is reachable from the
 * hero CTA and from the login page, so it no longer lives in the bar.
 * Takes its colour from `--nav-accent` (gold for guests).
 */
@Component({
  selector: 'app-auth-buttons',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './auth-buttons.html',
})
export class AuthButtons {}