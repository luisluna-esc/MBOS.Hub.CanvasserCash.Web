import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { WriteResponse, cleanParams } from '../../../core/http/api';
import { PagedResult } from '../../../core/http/paged-result';
import { Campaign, CampaignFilters, CampaignRequest } from './campaign.models';

@Injectable({ providedIn: 'root' })
export class CampaignService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/Campaigns`;

  async list(pageNumber: number, pageSize: number, filters: CampaignFilters): Promise<PagedResult<Campaign>> {
    const response = await firstValueFrom(
      this.http.get<{ data: PagedResult<Campaign> }>(this.url, { params: { pageNumber, pageSize, ...cleanParams(filters) } })
    );
    return response.data;
  }

  async get(campaignId: number): Promise<Campaign> {
    const response = await firstValueFrom(this.http.get<{ data: Campaign }>(`${this.url}/${campaignId}`));
    return response.data;
  }

  create(request: CampaignRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.post<WriteResponse>(this.url, request));
  }

  update(campaignId: number, request: CampaignRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.put<WriteResponse>(`${this.url}/${campaignId}`, request));
  }

  delete(campaignId: number): Promise<WriteResponse> {
    return firstValueFrom(this.http.delete<WriteResponse>(`${this.url}/${campaignId}`));
  }
}
