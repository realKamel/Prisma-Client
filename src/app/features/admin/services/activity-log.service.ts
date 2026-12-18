import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { mapActivityLogResponse } from '../models/activity-log.mapper';
import { ActivityLogResponse, ApiActivityLogResponseDto } from '../models/activity-log.model';

const EMPTY_RESPONSE: ActivityLogResponse = { stats: null, events: [], totalCount: 0 };

@Service()
export class ActivityLogService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/Admin/activity-logs`;

  public getActivityLog(skip = 0, take = 20): Observable<ActivityLogResponse> {
    const params = new HttpParams().set('skip', skip).set('take', take);

    return this.http
      .get<ApiActivityLogResponseDto | null>(this.endpoint, { params })
      .pipe(map((response) => (response ? mapActivityLogResponse(response) : EMPTY_RESPONSE)));
  }
}