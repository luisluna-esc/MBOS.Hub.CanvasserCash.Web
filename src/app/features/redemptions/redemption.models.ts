export interface Redemption extends Record<string, unknown> {
  redemptionId: number;
  canvasserId: number;
  prizeId: number;
  quantity: number;
  redemptionDate: string;
  notes: string | null;
  unitPrice: number;
  total: number;
  canvasserName?: string | null;
  teamName?: string | null;
  prizeName?: string | null;
}

export interface RedemptionRequest {
  canvasserId: number;
  prizeId: number;
  quantity: number;
  redemptionDate: string;
  notes: string | null;
}

export interface RedemptionFilters {
  campaignId?: number;
  teamId?: number;
  canvasserId?: number;
  prizeId?: number;
  dateFrom?: string;
  dateTo?: string;
  searchCriteria?: string;
}
