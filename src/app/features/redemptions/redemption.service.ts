import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { WriteResponse, cleanParams } from '../../core/http/api';
import { PagedResult } from '../../core/http/paged-result';
import { Redemption, RedemptionFilters, RedemptionRequest } from './redemption.models';

@Injectable({ providedIn: 'root' })
export class RedemptionService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/Redemptions`;

  async list(pageNumber: number, pageSize: number, filters: RedemptionFilters): Promise<PagedResult<Redemption>> {
    const response = await firstValueFrom(
      this.http.get<{ data: PagedResult<Redemption> }>(this.url, { params: { pageNumber, pageSize, ...cleanParams(filters) } })
    );
    return response.data;
  }

  create(request: RedemptionRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.post<WriteResponse>(this.url, request));
  }

  /** Anula el canje: los ColporCash vuelven al saldo y las unidades al premio. */
  delete(redemptionId: number): Promise<WriteResponse> {
    return firstValueFrom(this.http.delete<WriteResponse>(`${this.url}/${redemptionId}`));
  }
}
