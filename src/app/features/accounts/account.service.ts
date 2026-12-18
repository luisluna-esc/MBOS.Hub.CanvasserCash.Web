import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { cleanParams } from '../../core/http/api';
import { PagedResult } from '../../core/http/paged-result';
import { AccountFilters, CanvasserAccount, CanvasserAccountDetail, Dashboard, TeamRanking } from './account.models';

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/Accounts`;

  async list(pageNumber: number, pageSize: number, filters: AccountFilters): Promise<PagedResult<CanvasserAccount>> {
    const response = await firstValueFrom(
      this.http.get<{ data: PagedResult<CanvasserAccount> }>(this.url, {
        params: { pageNumber, pageSize, ...cleanParams(filters) },
      })
    );
    return response.data;
  }

  async detail(canvasserId: number): Promise<CanvasserAccountDetail> {
    const response = await firstValueFrom(this.http.get<{ data: CanvasserAccountDetail }>(`${this.url}/${canvasserId}`));
    return response.data;
  }

  async ranking(filters: AccountFilters): Promise<TeamRanking[]> {
    const response = await firstValueFrom(
      this.http.get<{ data: TeamRanking[] }>(`${this.url}/ranking`, { params: cleanParams(filters) })
    );
    return response.data;
  }

  async dashboard(filters: AccountFilters): Promise<Dashboard> {
    const response = await firstValueFrom(
      this.http.get<{ data: Dashboard }>(`${this.url}/dashboard`, { params: cleanParams(filters) })
    );
    return response.data;
  }

  accountsExcel(filters: AccountFilters): Promise<Blob> {
    return firstValueFrom(this.http.get(`${this.url}/excel`, { params: cleanParams(filters), responseType: 'blob' }));
  }

  rankingExcel(filters: AccountFilters): Promise<Blob> {
    return firstValueFrom(this.http.get(`${this.url}/ranking/excel`, { params: cleanParams(filters), responseType: 'blob' }));
  }
}
