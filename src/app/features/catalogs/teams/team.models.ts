export interface Team extends Record<string, unknown> {
  teamId: number;
  campaignId: number;
  name: string;
  leaderUserId: number | null;
  isActive: boolean;
  campaignName?: string | null;
  leaderName?: string | null;
  canvasserCount?: number;
}

export interface TeamRequest {
  teamId: number;
  campaignId: number;
  name: string;
  leaderUserId: number | null;
  isActive: boolean;
}

export interface TeamFilters {
  campaignId?: number;
  isActive?: boolean;
  searchCriteria?: string;
}
