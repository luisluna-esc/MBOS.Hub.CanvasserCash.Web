export interface Team extends Record<string, unknown> {
  teamId: number;
  campaignId: number;
  name: string;
  leaderUserIds: number[];
  isActive: boolean;
  campaignName?: string | null;
  leaderNames?: string | null;
  canvasserCount?: number;
}

export interface TeamRequest {
  teamId: number;
  campaignId: number;
  name: string;
  /** Un equipo puede tener varios líderes. */
  leaderUserIds: number[];
  isActive: boolean;
}

export interface TeamFilters {
  campaignId?: number;
  isActive?: boolean;
  searchCriteria?: string;
}
