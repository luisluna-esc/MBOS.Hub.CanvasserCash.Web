import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { WriteResponse, cleanParams } from '../../../core/http/api';
import { PagedResult } from '../../../core/http/paged-result';
import { Canvasser, CanvasserFilters, CanvasserRequest } from './canvasser.models';

@Injectable({ providedIn: 'root' })
export class CanvasserService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/Canvassers`;

  async list(pageNumber: number, pageSize: number, filters: CanvasserFilters): Promise<PagedResult<Canvasser>> {
    const response = await firstValueFrom(
      this.http.get<{ data: PagedResult<Canvasser> }>(this.url, { params: { pageNumber, pageSize, ...cleanParams(filters) } })
    );
    return response.data;
  }

  create(request: CanvasserRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.post<WriteResponse>(this.url, request));
  }

  update(canvasserId: number, request: CanvasserRequest): Promise<WriteResponse> {
    return firstValueFrom(this.http.put<WriteResponse>(`${this.url}/${canvasserId}`, request));
  }

  delete(canvasserId: number): Promise<WriteResponse> {
    return firstValueFrom(this.http.delete<WriteResponse>(`${this.url}/${canvasserId}`));
  }
}
