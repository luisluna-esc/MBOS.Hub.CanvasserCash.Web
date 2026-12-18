import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { WriteResponse, cleanParams } from '../../../core/http/api';
import { PagedResult } from '../../../core/http/paged-result';
import { Team, TeamFilters, TeamRequest } from './team.models';

@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/Teams`;

  async list(pageNumber: number, pageSize: number, filters: TeamFilters): Promise<PagedResult<Team>> {
    const response = await firstValueFrom(
      this.http.get<{ data: PagedResult<Team> }>(this.url, { params: { pageNumber, pageSize, ...cleanParams(filters) } })
    );
    return response.data;
  }

  create(request: TeamRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.post<WriteResponse>(this.url, request));
  }

  update(teamId: number, request: TeamRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.put<WriteResponse>(`${this.url}/${teamId}`, request));
  }

  delete(teamId: number): Promise<WriteResponse> {
    return firstValueFrom(this.http.delete<WriteResponse>(`${this.url}/${teamId}`));
  }
}
