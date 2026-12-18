/** Datos que se envían al crear o editar una campaña. */
export interface CampaignRequest {
  campaignId: number;
  name: string;
  startDate: string;
  endDate: string | null;
  hourValue: number;
  presentationValue: number;
  bookValue: number;
  bonusValue: number;
  bonusGoal: string | null;
  isActive: boolean;
}

/** Campaña tal como la lista el API (indexable para la tabla). */
export interface Campaign extends Record<string, unknown> {
  campaignId: number;
  name: string;
  startDate: string;
  endDate: string | null;
  hourValue: number;
  presentationValue: number;
  bookValue: number;
  bonusValue: number;
  bonusGoal: string | null;
  isActive: boolean;
}

export interface CampaignFilters {
  isActive?: boolean;
  searchCriteria?: string;
}
