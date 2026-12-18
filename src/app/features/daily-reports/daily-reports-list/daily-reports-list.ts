import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { CampaignContextService } from '../../../core/campaigns/campaign-context.service';
import { CatalogService, TeamItem } from '../../../core/catalogs/catalog.service';
import { formatCalendarDate } from '../../../core/dates/calendar-date';
import { DialogService } from '../../../core/dialog/dialog.service';
import { formatCash, formatQuantity } from '../../../core/format/cash';
import { apiErrorMessage } from '../../../core/http/api';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/toast/toast.service';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { ErrorState } from '../../../shared/components/error-state/error-state';
import { FilterField, Filters, FilterValues } from '../../../shared/components/filters/filters';
import { Table, TableAction, TableColumn } from '../../../shared/components/table/table';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { DailyReportFormDialog, DailyReportFormDialogData } from '../daily-report-form-dialog/daily-report-form-dialog';
import { DailyReport, DailyReportFilters } from '../daily-report.models';
import { DailyReportService } from '../daily-report.service';

/** Hoja "Reportes Diarios" del Excel: un registro por colportor y día. */
@Component({
  selector: 'app-daily-reports-list',
  imports: [Filters, Table, ErrorState, TranslatePipe],
  templateUrl: './daily-reports-list.html',
})
export class DailyReportsList {
  private readonly dailyReportService = inject(DailyReportService);
  private readonly catalogService = inject(CatalogService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly dialogService = inject(DialogService);
  private readonly languageService = inject(LanguageService);
  private readonly toastService = inject(ToastService);

  protected readonly rows = signal<DailyReport[]>([]);
  protected readonly totalRecords = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly errorCode = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly ready = signal(false);
  protected readonly initialFilters = signal<FilterValues>({});
  private readonly teams = signal<TeamItem[]>([]);

  private currentFilters: DailyReportFilters = {};

  protected readonly filterFields = computed<FilterField[]>(() => [
    {
      key: 'campaignId',
      label: this.languageService.t('common.campaign'),
      type: 'select',
      options: this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name })),
    },
    {
      key: 'teamId',
      label: this.languageService.t('common.team'),
      type: 'select',
      options: this.teams().map((t) => ({ value: String(t.id), label: t.name })),
    },
    { key: 'searchCriteria', label: this.languageService.t('dailyReports.filters.search'), type: 'text' },
    { key: 'dateFrom', label: this.languageService.t('common.dateFrom'), type: 'date' },
    { key: 'dateTo', label: this.languageService.t('common.dateTo'), type: 'date' },
  ]);

  protected readonly columns = computed<TableColumn<DailyReport>[]>(() => [
    { key: 'reportDate', header: this.languageService.t('dailyReports.columns.date'), format: (v) => formatCalendarDate(v) },
    { key: 'teamName', header: this.languageService.t('common.team') },
    { key: 'canvasserName', header: this.languageService.t('dailyReports.columns.canvasser') },
    { key: 'hours', header: this.languageService.t('dailyReports.columns.hours'), align: 'right', format: (v) => formatQuantity(v) },
    { key: 'presentations', header: this.languageService.t('dailyReports.columns.presentations'), align: 'right' },
    { key: 'books', header: this.languageService.t('dailyReports.columns.books'), align: 'right' },
    {
      key: 'hasBonus',
      header: this.languageService.t('dailyReports.columns.bonus'),
      align: 'center',
      format: (v) => this.languageService.t(v ? 'common.yes' : 'common.no'),
    },
    { key: 'earnedCash', header: this.languageService.t('dailyReports.columns.earned'), align: 'right', format: (v) => formatCash(v) },
  ]);

  protected readonly actions = computed<TableAction<DailyReport>[]>(() => [
    { label: this.languageService.t('common.edit'), icon: 'edit', onClick: (row) => this.openForm(row) },
    { label: this.languageService.t('common.delete'), icon: 'delete', variant: 'danger', onClick: (row) => this.confirmDelete(row) },
  ]);

  constructor() {
    void this.init();
  }

  private async init(): Promise<void> {
    await this.campaignContext.load();
    const campaignId = this.campaignContext.defaultCampaignId();
    this.currentFilters = { campaignId: campaignId ?? undefined };
    this.initialFilters.set({ campaignId: campaignId ? String(campaignId) : null });
    void this.loadTeams(campaignId);
    this.ready.set(true);
    void this.load();
  }

  private async loadTeams(campaignId: number | null | undefined): Promise<void> {
    this.teams.set(await this.catalogService.getTeams(campaignId).catch(() => []));
  }

  private async load(): Promise<void> {
    this.errorCode.set(null);
    this.loading.set(true);
    try {
      const result = await this.dailyReportService.list(this.pageNumber(), this.pageSize(), this.currentFilters);
      this.rows.set(result.items);
      this.totalRecords.set(result.totalRecords);
    } catch (error) {
      this.errorCode.set(error instanceof HttpErrorResponse ? error.status : 500);
    } finally {
      this.loading.set(false);
    }
  }

  protected onSearch(values: FilterValues): void {
    const campaignId = values['campaignId'] ? Number(values['campaignId']) : undefined;
    if (campaignId !== this.currentFilters.campaignId) {
      void this.loadTeams(campaignId);
    }
    this.currentFilters = {
      campaignId,
      teamId: values['teamId'] ? Number(values['teamId']) : undefined,
      searchCriteria: values['searchCriteria'] ?? undefined,
      dateFrom: values['dateFrom'] ?? undefined,
      dateTo: values['dateTo'] ?? undefined,
    };
    this.pageNumber.set(1);
    void this.load();
  }

  protected onClear(): void {
    this.currentFilters = {};
    void this.loadTeams(null);
    this.pageNumber.set(1);
    void this.load();
  }

  protected onPageChange(page: number): void {
    this.pageNumber.set(page);
    void this.load();
  }

  protected onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.pageNumber.set(1);
    void this.load();
  }

  protected openForm(report: DailyReport | null): void {
    const ref = this.dialogService.open<boolean, DailyReportFormDialogData, DailyReportFormDialog>(DailyReportFormDialog, {
      data: {
        report,
        campaignId: this.currentFilters.campaignId ?? this.campaignContext.defaultCampaignId(),
        teamId: this.currentFilters.teamId ?? null,
      },
    });
    ref.closed.subscribe((saved) => {
      if (saved) {
        void this.load();
      }
    });
  }

  private confirmDelete(row: DailyReport): void {
    const ref = this.dialogService.open<boolean, ConfirmDialogData, ConfirmDialog>(ConfirmDialog, {
      data: {
        title: this.languageService.t('dailyReports.delete.title'),
        message: this.languageService.t('dailyReports.delete.message', {
          name: row.canvasserName ?? '',
          date: formatCalendarDate(row.reportDate),
        }),
        confirmLabel: this.languageService.t('common.delete'),
      },
    });
    ref.closed.subscribe(async (confirmed) => {
      if (!confirmed) return;
      try {
        await this.dailyReportService.delete(row.dailyReportId);
        this.toastService.success(this.languageService.t('dailyReports.delete.success'));
        void this.load();
      } catch (error) {
        this.toastService.error(this.languageService.t('dailyReports.delete.error'), apiErrorMessage(error));
      }
    });
  }
}
