import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { WriteResponse, cleanParams } from '../../core/http/api';
import { PagedResult } from '../../core/http/paged-result';
import { DailyReport, DailyReportFilters, DailyReportRequest } from './daily-report.models';

@Injectable({ providedIn: 'root' })
export class DailyReportService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/DailyReports`;

  async list(pageNumber: number, pageSize: number, filters: DailyReportFilters): Promise<PagedResult<DailyReport>> {
    const response = await firstValueFrom(
      this.http.get<{ data: PagedResult<DailyReport> }>(this.url, { params: { pageNumber, pageSize, ...cleanParams(filters) } })
    );
    return response.data;
  }

  create(request: DailyReportRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.post<WriteResponse>(this.url, request));
  }

  update(dailyReportId: number, request: DailyReportRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.put<WriteResponse>(`${this.url}/${dailyReportId}`, request));
  }

  delete(dailyReportId: number): Promise<WriteResponse> {
    return firstValueFrom(this.http.delete<WriteResponse>(`${this.url}/${dailyReportId}`));
  }
}
