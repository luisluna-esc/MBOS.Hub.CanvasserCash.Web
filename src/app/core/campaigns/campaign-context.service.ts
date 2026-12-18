import { Injectable, computed, inject, signal } from '@angular/core';
import { CampaignItem, CatalogService } from '../catalogs/catalog.service';

/**
 * Campañas disponibles y la campaña por defecto (la activa más reciente). Las pantallas la
 * usan como valor inicial del filtro "Campaña": casi siempre se trabaja en la campaña en curso.
 */
@Injectable({ providedIn: 'root' })
export class CampaignContextService {
  private readonly catalogService = inject(CatalogService);
  private loading: Promise<CampaignItem[]> | null = null;

  readonly campaigns = signal<CampaignItem[]>([]);
  readonly defaultCampaignId = computed(() => {
    const campaigns = this.campaigns();
    return (campaigns.find((c) => c.isActive) ?? campaigns[0])?.id ?? null;
  });

  /** Carga las campañas una sola vez (o de nuevo si `force`, ej. después de crear una). */
  async load(force = false): Promise<CampaignItem[]> {
    if (!this.loading || force) {
      this.loading = this.catalogService.getCampaigns().then(
        (items) => {
          this.campaigns.set(items);
          return items;
        },
        () => {
          this.loading = null;
          return [];
        }
      );
    }
    return this.loading;
  }
}
