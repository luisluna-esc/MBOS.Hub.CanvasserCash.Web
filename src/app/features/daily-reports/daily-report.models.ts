export interface DailyReport extends Record<string, unknown> {
  dailyReportId: number;
  canvasserId: number;
  reportDate: string;
  hours: number;
  presentations: number;
  books: number;
  hasBonus: boolean;
  notes: string | null;
  /** Billetes ganados: lo calcula el servidor con los valores de la campaña. */
  earnedCash: number;
  canvasserName?: string | null;
  teamId?: number;
  teamName?: string | null;
}

export interface DailyReportRequest {
  dailyReportId: number;
  canvasserId: number;
  reportDate: string;
  hours: number;
  presentations: number;
  books: number;
  hasBonus: boolean;
  notes: string | null;
}

export interface DailyReportFilters {
  campaignId?: number;
  teamId?: number;
  canvasserId?: number;
  dateFrom?: string;
  dateTo?: string;
  searchCriteria?: string;
}

/** Valores de la campaña con los que se calcula el reporte (hoja "Configuracion"). */
export interface CampaignValues {
  hourValue: number;
  presentationValue: number;
  bookValue: number;
  bonusValue: number;
  bonusGoal: string | null;
}

/** Misma fórmula que el Excel y que el backend (DailyReportService.Calculate). */
export function calculateEarnedCash(
  values: CampaignValues,
  hours: number,
  presentations: number,
  books: number,
  hasBonus: boolean
): number {
  return (
    hours * values.hourValue +
    presentations * values.presentationValue +
    books * values.bookValue +
    (hasBonus ? values.bonusValue : 0)
  );
}
