import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { WriteResponse, cleanParams } from '../../../core/http/api';
import { PagedResult } from '../../../core/http/paged-result';
import { Prize, PrizeFilters, PrizeRequest } from './prize.models';

@Injectable({ providedIn: 'root' })
export class PrizeService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/Prizes`;

  async list(pageNumber: number, pageSize: number, filters: PrizeFilters): Promise<PagedResult<Prize>> {
    const response = await firstValueFrom(
      this.http.get<{ data: PagedResult<Prize> }>(this.url, { params: { pageNumber, pageSize, ...cleanParams(filters) } })
    );
    return response.data;
  }

  create(request: PrizeRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.post<WriteResponse>(this.url, request));
  }

  update(prizeId: number, request: PrizeRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.put<WriteResponse>(`${this.url}/${prizeId}`, request));
  }

  delete(prizeId: number): Promise<WriteResponse> {
    return firstValueFrom(this.http.delete<WriteResponse>(`${this.url}/${prizeId}`));
  }
}
