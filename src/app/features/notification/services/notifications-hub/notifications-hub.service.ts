import { Service } from '@angular/core';
import { HubConnection } from '@microsoft/signalr';
import { Observable, Subject } from 'rxjs';
import { SignalRHub } from '../../../../core/services/realtime/signalr-hub';
import { NotificationDto } from '../../models/notifications.models';

/**
 * Transport-only wrapper around the `/api/hubs/notifications` SignalR hub.
 *
 * Server contract (`INotificationHubClient`): a single `NotificationsReceived` event
 * that carries a batch, because one domain event can notify the same user about
 * several things at once. The backend addresses the user directly (SignalR user
 * mapping over the JWT `sub` claim), so the client needs no group subscriptions.
 */
@Service()
export class NotificationsHubService extends SignalRHub {
  protected readonly hubUrl = '/api/hubs/notifications';

  private readonly receivedSubject = new Subject<readonly NotificationDto[]>();

  public readonly received$: Observable<readonly NotificationDto[]> =
    this.receivedSubject.asObservable();

  protected registerHandlers(connection: HubConnection): void {
    connection.on('NotificationsReceived', (notifications: NotificationDto[]) =>
      this.receivedSubject.next(notifications),
    );
  }
}
