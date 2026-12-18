export interface Canvasser extends Record<string, unknown> {
  canvasserId: number;
  teamId: number;
  fullName: string;
  documentNumber: string | null;
  phone: string | null;
  isActive: boolean;
  teamName?: string | null;
  campaignId?: number;
}

export interface CanvasserRequest {
  canvasserId: number;
  teamId: number;
  fullName: string;
  documentNumber: string | null;
  phone: string | null;
  isActive: boolean;
}

export interface CanvasserFilters {
  campaignId?: number;
  teamId?: number;
  isActive?: boolean;
  searchCriteria?: string;
}
