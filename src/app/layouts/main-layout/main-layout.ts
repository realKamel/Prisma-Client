import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideFileExclamationPoint } from '@ng-icons/lucide';
import { filter, map, startWith } from 'rxjs';
import { ConfigService } from '../../core/services/configuration/config';
import { FooterComponent } from '../../features/common/components/footer/footer';
import { NavbarComponent } from '../../features/common/components/navbar/navbar';
// import { AiChatComponent } from '../../features/student/components/ai-chat-component/ai-chat-component';
import { StarsCanvas } from '../../features/common/components/stars-canvas/stars-canvas';
import { NotificationStore } from '../../features/notification/notification-store/notification.store';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, StarsCanvas, NavbarComponent, FooterComponent, NgIcon],
  templateUrl: './main-layout.html',
  viewProviders: [provideIcons({ lucideFileExclamationPoint })],
})
export class MainLayoutPageComponent {
  private readonly router = inject(Router);

  protected readonly configService = inject(ConfigService);
  protected readonly pertinentConfig = this.configService.config;
  protected readonly errorMessage = this.configService.errorMessage;
  // private readonly auth = inject(AuthStore);
  // protected isAuthenticated = this.auth.isAuthenticated;

  /**
   * The messenger owns the whole viewport, like WhatsApp: no page scroll and no
   * footer fighting the composer for the bottom edge.
   */
  protected readonly isFullHeightRoute = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => isMessagesUrl(event.urlAfterRedirects)),
      startWith(isMessagesUrl(this.router.url)),
    ),
    { initialValue: false },
  );

  constructor() {
    // The notification hub follows the session, so the store starts with the shell
    // rather than the root bundle: realtime works on every page while SignalR stays
    // out of the initial download.
    inject(NotificationStore);
  }
}

function isMessagesUrl(url: string): boolean {
  const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  return path === '/messages';
}
