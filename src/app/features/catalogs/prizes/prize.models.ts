export interface Prize extends Record<string, unknown> {
  prizeId: number;
  campaignId: number;
  name: string;
  description: string | null;
  price: number;
  /** Unidades disponibles; null = sin límite. */
  stock: number | null;
  isActive: boolean;
}

export type PrizeRequest = Prize;

export interface PrizeFilters {
  campaignId?: number;
  isActive?: boolean;
  searchCriteria?: string;
}
