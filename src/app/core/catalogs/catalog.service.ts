import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CatalogItem } from './catalog.models';

/** Catálogos pequeños usados como opciones de combos; se piden completos de una vez. */
const LOOKUP_PAGE_SIZE = 500;

interface RawPagedResponse<T> {
  data: { items: T[] };
}

export interface CampaignItem extends CatalogItem {
  isActive: boolean;
}

export interface TeamItem extends CatalogItem {
  campaignId: number;
}

export interface CanvasserItem extends CatalogItem {
  teamId: number;
  teamName: string;
  campaignId: number;
}

export interface PrizeItem extends CatalogItem {
  price: number;
  stock: number | null;
}

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);

  /** Campañas: primero las activas y luego por fecha de inicio (la más reciente primero). */
  getCampaigns(): Promise<CampaignItem[]> {
    return this.fetch<{ campaignId: number; name: string; isActive: boolean }, CampaignItem>('Campaigns', (item) => ({
      id: item.campaignId,
      name: item.name,
      isActive: item.isActive,
    }));
  }

  getTeams(campaignId?: number | null): Promise<TeamItem[]> {
    return this.fetch<{ teamId: number; name: string; campaignId: number }, TeamItem>(
      'Teams',
      (item) => ({ id: item.teamId, name: item.name, campaignId: item.campaignId }),
      { isActive: 'true', ...(campaignId ? { campaignId } : {}) }
    );
  }

  getCanvassers(campaignId?: number | null, teamId?: number | null): Promise<CanvasserItem[]> {
    return this.fetch<
      { canvasserId: number; fullName: string; teamId: number; teamName: string; campaignId: number },
      CanvasserItem
    >(
      'Canvassers',
      (item) => ({
        id: item.canvasserId,
        name: item.fullName,
        teamId: item.teamId,
        teamName: item.teamName,
        campaignId: item.campaignId,
      }),
      { isActive: 'true', ...(campaignId ? { campaignId } : {}), ...(teamId ? { teamId } : {}) }
    );
  }

  getPrizes(campaignId?: number | null): Promise<PrizeItem[]> {
    return this.fetch<{ prizeId: number; name: string; price: number; stock: number | null }, PrizeItem>(
      'Prizes',
      (item) => ({ id: item.prizeId, name: item.name, price: item.price, stock: item.stock }),
      { isActive: 'true', ...(campaignId ? { campaignId } : {}) }
    );
  }

  getUsers(): Promise<CatalogItem[]> {
    return this.fetch<{ appUserId: number; firstName: string; lastName: string }>('AppUsers', (item) => ({
      id: item.appUserId,
      name: `${item.firstName} ${item.lastName}`.trim(),
    }));
  }

  getRoles(): Promise<CatalogItem[]> {
    return this.fetch<{ roleId: number; name: string }>('Roles', (item) => ({
      id: item.roleId,
      name: item.name,
    }));
  }

  private async fetch<T, R = CatalogItem>(
    resource: string,
    map: (item: T) => R,
    extraParams?: Record<string, string | number>
  ): Promise<R[]> {
    const response = await firstValueFrom(
      this.http.get<RawPagedResponse<T>>(`${environment.apiUrl}/${resource}`, {
        params: { pageSize: LOOKUP_PAGE_SIZE, pageNumber: 1, ...extraParams },
      })
    );
    return response.data.items.map(map);
  }
}
