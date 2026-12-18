import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { CampaignContextService } from '../../core/campaigns/campaign-context.service';
import { formatCash, formatQuantity } from '../../core/format/cash';
import { downloadBlob } from '../../core/http/api';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from '../../core/toast/toast.service';
import { BarChart, BarChartItem } from '../../shared/components/bar-chart/bar-chart';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { ExcelDownloadButton } from '../../shared/components/excel-download-button/excel-download-button';
import { FilterField, Filters, FilterValues } from '../../shared/components/filters/filters';
import { Icon } from '../../shared/components/icon/icon';
import { Table, TableColumn } from '../../shared/components/table/table';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { AccountFilters, TeamRanking } from '../accounts/account.models';
import { AccountService } from '../accounts/account.service';

/** Colores del podio (oro, plata, bronce) dentro de la paleta de gráficos del tema. */
export const PODIUM_COLORS = ['bg-chart-4', 'bg-chart-2', 'bg-chart-6'];

/** Hoja "Ranking por Equipos": equipos ordenados por ColporCash ganados. */
@Component({
  selector: 'app-ranking',
  imports: [Filters, Table, ErrorState, ExcelDownloadButton, BarChart, Icon, TranslatePipe],
  templateUrl: './ranking.html',
})
export class Ranking {
  private readonly accountService = inject(AccountService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly languageService = inject(LanguageService);
  private readonly toastService = inject(ToastService);

  protected readonly rows = signal<TeamRanking[]>([]);
  protected readonly errorCode = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly downloading = signal(false);
  protected readonly ready = signal(false);
  protected readonly initialFilters = signal<FilterValues>({});
  protected readonly formatCash = formatCash;
  protected readonly podiumColors = PODIUM_COLORS;

  private currentFilters: AccountFilters = {};

  protected readonly filterFields = computed<FilterField[]>(() => [
    {
      key: 'campaignId',
      label: this.languageService.t('common.campaign'),
      type: 'select',
      options: this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name })),
    },
  ]);

  protected readonly podium = computed(() => this.rows().slice(0, 3));

  protected readonly chartItems = computed<BarChartItem[]>(() =>
    this.rows().map((row, index) => ({
      label: row.teamName,
      value: row.totalEarned,
      colorClass: PODIUM_COLORS[index] ?? 'bg-primary',
    }))
  );

  protected readonly totals = computed(() => {
    const rows = this.rows();
    return {
      members: rows.reduce((sum, r) => sum + r.activeMembers, 0),
      hours: rows.reduce((sum, r) => sum + r.totalHours, 0),
      presentations: rows.reduce((sum, r) => sum + r.totalPresentations, 0),
      books: rows.reduce((sum, r) => sum + r.totalBooks, 0),
      earned: rows.reduce((sum, r) => sum + r.totalEarned, 0),
      redeemed: rows.reduce((sum, r) => sum + r.totalRedeemed, 0),
      balance: rows.reduce((sum, r) => sum + r.balance, 0),
    };
  });

  protected readonly columns = computed<TableColumn<TeamRanking>[]>(() => [
    { key: 'position', header: '#', align: 'center' },
    { key: 'teamName', header: this.languageService.t('ranking.columns.team') },
    { key: 'activeMembers', header: this.languageService.t('ranking.columns.members'), align: 'right' },
    { key: 'totalHours', header: this.languageService.t('ranking.columns.hours'), align: 'right', format: (v) => formatQuantity(v) },
    { key: 'totalPresentations', header: this.languageService.t('ranking.columns.presentations'), align: 'right', format: (v) => formatQuantity(v) },
    { key: 'totalBooks', header: this.languageService.t('ranking.columns.books'), align: 'right', format: (v) => formatQuantity(v) },
    { key: 'totalEarned', header: this.languageService.t('ranking.columns.earned'), align: 'right', format: (v) => formatCash(v) },
    { key: 'totalRedeemed', header: this.languageService.t('ranking.columns.redeemed'), align: 'right', format: (v) => formatCash(v) },
    { key: 'balance', header: this.languageService.t('ranking.columns.balance'), align: 'right', format: (v) => formatCash(v) },
  ]);

  constructor() {
    void this.init();
  }

  private async init(): Promise<void> {
    await this.campaignContext.load();
    const campaignId = this.campaignContext.defaultCampaignId();
    this.currentFilters = { campaignId: campaignId ?? undefined };
    this.initialFilters.set({ campaignId: campaignId ? String(campaignId) : null });
    this.ready.set(true);
    void this.load();
  }

  private async load(): Promise<void> {
    this.errorCode.set(null);
    this.loading.set(true);
    try {
      this.rows.set(await this.accountService.ranking(this.currentFilters));
    } catch (error) {
      this.errorCode.set(error instanceof HttpErrorResponse ? error.status : 500);
    } finally {
      this.loading.set(false);
    }
  }

  protected onSearch(values: FilterValues): void {
    this.currentFilters = { campaignId: values['campaignId'] ? Number(values['campaignId']) : undefined };
    void this.load();
  }

  protected onClear(): void {
    this.currentFilters = {};
    void this.load();
  }

  protected async downloadExcel(): Promise<void> {
    this.downloading.set(true);
    try {
      downloadBlob(await this.accountService.rankingExcel(this.currentFilters), 'ranking-equipos.xlsx');
    } catch {
      this.toastService.error(this.languageService.t('common.excel.error'));
    } finally {
      this.downloading.set(false);
    }
  }
}
