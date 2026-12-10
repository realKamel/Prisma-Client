import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { PagedResult } from '../../../../shared/models/paged-result.model';
import { FilterKey, LogEntry } from '../../models/log.model';

@Injectable({ providedIn: 'root' })
export class LogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/Assistants/detailed-logs`;

  public getLogs(
    pageNumber: number,
    pageSize: number,
    type: FilterKey,
  ): Observable<PagedResult<LogEntry>> {
    let params = new HttpParams().set('pageNumber', pageNumber).set('pageSize', pageSize);
    if (type !== 'all') params = params.set('type', type);
    return this.http.get<PagedResult<LogEntry>>(this.baseUrl, { params });
  }
}