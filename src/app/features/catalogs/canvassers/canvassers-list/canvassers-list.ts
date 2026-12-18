import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { CampaignContextService } from '../../../../core/campaigns/campaign-context.service';
import { CatalogService, TeamItem } from '../../../../core/catalogs/catalog.service';
import { DialogService } from '../../../../core/dialog/dialog.service';
import { apiErrorMessage } from '../../../../core/http/api';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { ConfirmDialog, ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { FilterField, Filters, FilterValues } from '../../../../shared/components/filters/filters';
import { Table, TableAction, TableColumn } from '../../../../shared/components/table/table';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { CanvasserFormDialog, CanvasserFormDialogData } from '../canvasser-form-dialog/canvasser-form-dialog';
import { Canvasser, CanvasserFilters } from '../canvasser.models';
import { CanvasserService } from '../canvasser.service';

@Component({
  selector: 'app-canvassers-list',
  imports: [Filters, Table, ErrorState, TranslatePipe],
  templateUrl: './canvassers-list.html',
})
export class CanvassersList {
  private readonly canvasserService = inject(CanvasserService);
  private readonly catalogService = inject(CatalogService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly dialogService = inject(DialogService);
  private readonly languageService = inject(LanguageService);
  private readonly toastService = inject(ToastService);

  protected readonly rows = signal<Canvasser[]>([]);
  protected readonly totalRecords = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly errorCode = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly ready = signal(false);
  protected readonly initialFilters = signal<FilterValues>({});
  private readonly teams = signal<TeamItem[]>([]);

  private currentFilters: CanvasserFilters = {};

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
    { key: 'searchCriteria', label: this.languageService.t('canvassers.filters.search'), type: 'text' },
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

  protected readonly columns = computed<TableColumn<Canvasser>[]>(() => [
    { key: 'fullName', header: this.languageService.t('canvassers.columns.name') },
    { key: 'teamName', header: this.languageService.t('common.team') },
    { key: 'documentNumber', header: this.languageService.t('canvassers.columns.document'), format: (v) => (v as string) || '—' },
    { key: 'phone', header: this.languageService.t('canvassers.columns.phone'), format: (v) => (v as string) || '—' },
    {
      key: 'isActive',
      header: this.languageService.t('common.status'),
      align: 'center',
      format: (v) => this.languageService.t(v ? 'common.active' : 'common.inactive'),
    },
  ]);

  protected readonly actions = computed<TableAction<Canvasser>[]>(() => [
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
      const result = await this.canvasserService.list(this.pageNumber(), this.pageSize(), this.currentFilters);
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
      isActive: values['isActive'] ? values['isActive'] === 'true' : undefined,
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

  protected openForm(canvasser: Canvasser | null): void {
    const ref = this.dialogService.open<boolean, CanvasserFormDialogData, CanvasserFormDialog>(CanvasserFormDialog, {
      data: {
        canvasser,
        campaignId: canvasser?.campaignId ?? this.currentFilters.campaignId ?? this.campaignContext.defaultCampaignId(),
        teamId: this.currentFilters.teamId ?? null,
      },
    });
    ref.closed.subscribe((saved) => {
      if (saved) {
        void this.load();
      }
    });
  }

  private confirmDelete(row: Canvasser): void {
    const ref = this.dialogService.open<boolean, ConfirmDialogData, ConfirmDialog>(ConfirmDialog, {
      data: {
        title: this.languageService.t('canvassers.delete.title'),
        message: this.languageService.t('canvassers.delete.message', { name: row.fullName }),
        confirmLabel: this.languageService.t('common.delete'),
      },
    });
    ref.closed.subscribe(async (confirmed) => {
      if (!confirmed) return;
      try {
        await this.canvasserService.delete(row.canvasserId);
        this.toastService.success(this.languageService.t('canvassers.delete.success'));
        void this.load();
      } catch (error) {
        this.toastService.error(this.languageService.t('canvassers.delete.error'), apiErrorMessage(error));
      }
    });
  }
}
