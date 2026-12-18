import { DailyReport } from '../daily-reports/daily-report.models';
import { Redemption } from '../redemptions/redemption.models';

/** Una fila de la hoja "Cuenta Individual". */
export interface CanvasserAccount extends Record<string, unknown> {
  canvasserId: number;
  fullName: string;
  teamId: number;
  teamName: string;
  isActive: boolean;
  reportCount: number;
  bonusCount: number;
  totalHours: number;
  totalPresentations: number;
  totalBooks: number;
  totalEarned: number;
  totalRedeemed: number;
  balance: number;
}

export interface CanvasserAccountDetail {
  summary: CanvasserAccount;
  reports: DailyReport[];
  redemptions: Redemption[];
}

/** Una fila de la hoja "Ranking por Equipos". */
export interface TeamRanking extends Record<string, unknown> {
  position: number;
  teamId: number;
  teamName: string;
  activeMembers: number;
  totalHours: number;
  totalPresentations: number;
  totalBooks: number;
  totalEarned: number;
  totalRedeemed: number;
  balance: number;
}

export interface Dashboard {
  campaignId: number | null;
  campaignName: string | null;
  activeCanvassers: number;
  reportCount: number;
  totalHours: number;
  totalPresentations: number;
  totalBooks: number;
  totalEarned: number;
  totalRedeemed: number;
  balance: number;
  teams: TeamRanking[];
  topCanvassers: CanvasserAccount[];
  daily: { date: string; earned: number }[];
}

export interface AccountFilters {
  campaignId?: number;
  teamId?: number;
  searchCriteria?: string;
}
