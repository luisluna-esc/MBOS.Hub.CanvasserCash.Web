import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { CampaignContextService } from '../../../../core/campaigns/campaign-context.service';
import { formatCalendarDate } from '../../../../core/dates/calendar-date';
import { DialogService } from '../../../../core/dialog/dialog.service';
import { formatCash } from '../../../../core/format/cash';
import { apiErrorMessage } from '../../../../core/http/api';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { ConfirmDialog, ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { FilterField, Filters, FilterValues } from '../../../../shared/components/filters/filters';
import { Table, TableAction, TableColumn } from '../../../../shared/components/table/table';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { CampaignFormDialog, CampaignFormDialogData } from '../campaign-form-dialog/campaign-form-dialog';
import { Campaign, CampaignFilters } from '../campaign.models';
import { CampaignService } from '../campaign.service';

@Component({
  selector: 'app-campaigns-list',
  imports: [Filters, Table, ErrorState, TranslatePipe],
  templateUrl: './campaigns-list.html',
})
export class CampaignsList {
  private readonly campaignService = inject(CampaignService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly dialogService = inject(DialogService);
  private readonly languageService = inject(LanguageService);
  private readonly toastService = inject(ToastService);

  protected readonly rows = signal<Campaign[]>([]);
  protected readonly totalRecords = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly errorCode = signal<number | null>(null);
  protected readonly loading = signal(false);

  private currentFilters: CampaignFilters = {};

  protected readonly filterFields = computed<FilterField[]>(() => [
    { key: 'searchCriteria', label: this.languageService.t('campaigns.filters.search'), type: 'text' },
    {
      key: 'isActive',
      label: this.languageService.t('common.status'),
      type: 'select',
      options: [
        { value: 'true', label: this.languageService.t('common.active') },
        { value: 'false', label: this.languageService.t('common.inactive') },
      ],
    },
  ]);

  protected readonly columns = computed<TableColumn<Campaign>[]>(() => [
    { key: 'name', header: this.languageService.t('campaigns.columns.name') },
    { key: 'startDate', header: this.languageService.t('campaigns.columns.startDate'), format: (v) => formatCalendarDate(v) },
    { key: 'endDate', header: this.languageService.t('campaigns.columns.endDate'), format: (v) => (v ? formatCalendarDate(v) : '—') },
    { key: 'hourValue', header: this.languageService.t('campaigns.columns.hourValue'), align: 'right', format: (v) => formatCash(v) },
    { key: 'presentationValue', header: this.languageService.t('campaigns.columns.presentationValue'), align: 'right', format: (v) => formatCash(v) },
    { key: 'bookValue', header: this.languageService.t('campaigns.columns.bookValue'), align: 'right', format: (v) => formatCash(v) },
    { key: 'bonusValue', header: this.languageService.t('campaigns.columns.bonusValue'), align: 'right', format: (v) => formatCash(v) },
    {
      key: 'isActive',
      header: this.languageService.t('common.status'),
      align: 'center',
      format: (v) => this.languageService.t(v ? 'common.active' : 'common.inactive'),
    },
  ]);

  protected readonly actions = computed<TableAction<Campaign>[]>(() => [
    { label: this.languageService.t('common.edit'), icon: 'edit', onClick: (row) => this.openForm(row) },
    { label: this.languageService.t('common.delete'), icon: 'delete', variant: 'danger', onClick: (row) => this.confirmDelete(row) },
  ]);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    this.errorCode.set(null);
    this.loading.set(true);
    try {
      const result = await this.campaignService.list(this.pageNumber(), this.pageSize(), this.currentFilters);
      this.rows.set(result.items);
      this.totalRecords.set(result.totalRecords);
    } catch (error) {
      this.errorCode.set(error instanceof HttpErrorResponse ? error.status : 500);
    } finally {
      this.loading.set(false);
    }
  }

  protected onSearch(values: FilterValues): void {
    this.currentFilters = {
      searchCriteria: values['searchCriteria'] ?? undefined,
      isActive: values['isActive'] ? values['isActive'] === 'true' : undefined,
    };
    this.pageNumber.set(1);
    void this.load();
  }

  protected onClear(): void {
    this.currentFilters = {};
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

  protected openForm(campaign: Campaign | null): void {
    const ref = this.dialogService.open<boolean, CampaignFormDialogData, CampaignFormDialog>(CampaignFormDialog, {
      data: { campaign },
    });
    ref.closed.subscribe((saved) => {
      if (saved) {
        void this.campaignContext.load(true);
        void this.load();
      }
    });
  }

  private confirmDelete(row: Campaign): void {
    const ref = this.dialogService.open<boolean, ConfirmDialogData, ConfirmDialog>(ConfirmDialog, {
      data: {
        title: this.languageService.t('campaigns.delete.title'),
        message: this.languageService.t('campaigns.delete.message', { name: row.name }),
        confirmLabel: this.languageService.t('common.delete'),
      },
    });
    ref.closed.subscribe(async (confirmed) => {
      if (!confirmed) return;
      try {
        await this.campaignService.delete(row.campaignId);
        this.toastService.success(this.languageService.t('campaigns.delete.success'));
        void this.campaignContext.load(true);
        void this.load();
      } catch (error) {
        this.toastService.error(this.languageService.t('campaigns.delete.error'), apiErrorMessage(error));
      }
    });
  }
}
