import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { CampaignContextService } from '../../../core/campaigns/campaign-context.service';
import { CatalogService, TeamItem } from '../../../core/catalogs/catalog.service';
import { DialogService } from '../../../core/dialog/dialog.service';
import { formatCash, formatQuantity } from '../../../core/format/cash';
import { downloadBlob } from '../../../core/http/api';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/toast/toast.service';
import { ErrorState } from '../../../shared/components/error-state/error-state';
import { ExcelDownloadButton } from '../../../shared/components/excel-download-button/excel-download-button';
import { FilterField, Filters, FilterValues } from '../../../shared/components/filters/filters';
import { Table, TableAction, TableColumn } from '../../../shared/components/table/table';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { AccountDetailDialog, AccountDetailDialogData } from '../account-detail-dialog/account-detail-dialog';
import { AccountFilters, CanvasserAccount } from '../account.models';
import { AccountService } from '../account.service';

/** Hoja "Cuenta Individual": totales de cada colportor y su saldo disponible. */
@Component({
  selector: 'app-accounts-list',
  imports: [Filters, Table, ErrorState, ExcelDownloadButton, TranslatePipe],
  templateUrl: './accounts-list.html',
})
export class AccountsList {
  private readonly accountService = inject(AccountService);
  private readonly catalogService = inject(CatalogService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly dialogService = inject(DialogService);
  private readonly languageService = inject(LanguageService);
  private readonly toastService = inject(ToastService);

  protected readonly rows = signal<CanvasserAccount[]>([]);
  protected readonly totalRecords = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(20);
  protected readonly errorCode = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly downloading = signal(false);
  protected readonly ready = signal(false);
  protected readonly initialFilters = signal<FilterValues>({});
  private readonly teams = signal<TeamItem[]>([]);

  private currentFilters: AccountFilters = {};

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
    { key: 'searchCriteria', label: this.languageService.t('accounts.filters.search'), type: 'text' },
  ]);

  protected readonly columns = computed<TableColumn<CanvasserAccount>[]>(() => [
    { key: 'fullName', header: this.languageService.t('accounts.columns.name') },
    { key: 'teamName', header: this.languageService.t('common.team') },
    { key: 'totalHours', header: this.languageService.t('accounts.columns.hours'), align: 'right', format: (v) => formatQuantity(v) },
    { key: 'totalPresentations', header: this.languageService.t('accounts.columns.presentations'), align: 'right', format: (v) => formatQuantity(v) },
    { key: 'totalBooks', header: this.languageService.t('accounts.columns.books'), align: 'right', format: (v) => formatQuantity(v) },
    { key: 'totalEarned', header: this.languageService.t('accounts.columns.earned'), align: 'right', format: (v) => formatCash(v) },
    { key: 'totalRedeemed', header: this.languageService.t('accounts.columns.redeemed'), align: 'right', format: (v) => formatCash(v) },
    { key: 'balance', header: this.languageService.t('accounts.columns.balance'), align: 'right', format: (v) => formatCash(v) },
  ]);

  protected readonly actions = computed<TableAction<CanvasserAccount>[]>(() => [
    { label: this.languageService.t('accounts.viewDetail'), icon: 'view', onClick: (row) => this.openDetail(row) },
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
      const result = await this.accountService.list(this.pageNumber(), this.pageSize(), this.currentFilters);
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

  protected async downloadExcel(): Promise<void> {
    this.downloading.set(true);
    try {
      const { searchCriteria: _ignored, ...filters } = this.currentFilters;
      downloadBlob(await this.accountService.accountsExcel(filters), 'cuenta-individual.xlsx');
    } catch {
      this.toastService.error(this.languageService.t('common.excel.error'));
    } finally {
      this.downloading.set(false);
    }
  }

  private openDetail(row: CanvasserAccount): void {
    this.dialogService.open<void, AccountDetailDialogData, AccountDetailDialog>(AccountDetailDialog, {
      data: { canvasserId: row.canvasserId, name: row.fullName },
    });
  }
}
