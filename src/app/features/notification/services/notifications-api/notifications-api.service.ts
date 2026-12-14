import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { NotificationPage, NotificationsQueryCursor } from '../../models/notifications.models';

/**
 * REST half of the notification feature. The realtime half lives in
 * `NotificationsHubService`; these endpoints hydrate the list and the unread badge
 * and remain the write path for read receipts (a hub round-trip buys nothing here).
 */
@Service()
export class NotificationsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/notifications`;

  /** `GET /notifications` — newest-first cursor page. */
  public getNotifications(
    before: NotificationsQueryCursor | null = null,
    pageSize = 30,
  ): Observable<NotificationPage> {
    let params = new HttpParams().set('pageSize', String(pageSize));

    if (before) {
      params = params
        .set('beforeCreatedAt', before.createdAt)
        .set('beforeNotificationId', before.notificationId);
    }

    return this.http.get<NotificationPage>(this.baseUrl, { params });
  }

  /** `GET /notifications/unread-count` — server truth for the badge on login and resync. */
  public getUnreadCount(): Observable<number> {
    return this.http.get<number>(`${this.baseUrl}/unread-count`);
  }

  /** `PUT /notifications/{id}/read` — idempotent, scoped to the current user. */
  public markAsRead(id: string): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/${id}/read`, null);
  }

  /** `PUT /notifications/read` — marks every unread notification of the user. */
  public markAllAsRead(): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/read`, null);
  }
}
