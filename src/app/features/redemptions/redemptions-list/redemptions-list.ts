import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { CampaignContextService } from '../../../core/campaigns/campaign-context.service';
import { CatalogService, TeamItem } from '../../../core/catalogs/catalog.service';
import { formatCalendarDate } from '../../../core/dates/calendar-date';
import { DialogService } from '../../../core/dialog/dialog.service';
import { formatCash } from '../../../core/format/cash';
import { apiErrorMessage } from '../../../core/http/api';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/toast/toast.service';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { ErrorState } from '../../../shared/components/error-state/error-state';
import { FilterField, Filters, FilterValues } from '../../../shared/components/filters/filters';
import { Table, TableAction, TableColumn } from '../../../shared/components/table/table';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { RedemptionFormDialog, RedemptionFormDialogData } from '../redemption-form-dialog/redemption-form-dialog';
import { Redemption, RedemptionFilters } from '../redemption.models';
import { RedemptionService } from '../redemption.service';

/** Roles que registran y anulan canjes (igual que AppRoles.Admins en el backend). */
const ADMIN_ROLES = ['M-BOS', 'Administrador'];

/** Canjes de ColporCash por premios de la tienda ("ColporCash Canjeados" del Excel). */
@Component({
  selector: 'app-redemptions-list',
  imports: [Filters, Table, ErrorState, TranslatePipe],
  templateUrl: './redemptions-list.html',
})
export class RedemptionsList {
  private readonly redemptionService = inject(RedemptionService);
  private readonly catalogService = inject(CatalogService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly authService = inject(AuthService);
  private readonly dialogService = inject(DialogService);
  private readonly languageService = inject(LanguageService);
  private readonly toastService = inject(ToastService);

  protected readonly rows = signal<Redemption[]>([]);
  protected readonly totalRecords = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly errorCode = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly ready = signal(false);
  protected readonly initialFilters = signal<FilterValues>({});
  private readonly teams = signal<TeamItem[]>([]);

  protected readonly canManage = computed(() => this.authService.roles().some((role) => ADMIN_ROLES.includes(role)));

  private currentFilters: RedemptionFilters = {};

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
    { key: 'searchCriteria', label: this.languageService.t('redemptions.filters.search'), type: 'text' },
    { key: 'dateFrom', label: this.languageService.t('common.dateFrom'), type: 'date' },
    { key: 'dateTo', label: this.languageService.t('common.dateTo'), type: 'date' },
  ]);

  protected readonly columns = computed<TableColumn<Redemption>[]>(() => [
    { key: 'redemptionDate', header: this.languageService.t('redemptions.columns.date'), format: (v) => formatCalendarDate(v) },
    { key: 'canvasserName', header: this.languageService.t('redemptions.columns.canvasser') },
    { key: 'teamName', header: this.languageService.t('common.team') },
    { key: 'prizeName', header: this.languageService.t('redemptions.columns.prize') },
    { key: 'quantity', header: this.languageService.t('redemptions.columns.quantity'), align: 'right' },
    { key: 'unitPrice', header: this.languageService.t('redemptions.columns.unitPrice'), align: 'right', format: (v) => formatCash(v) },
    { key: 'total', header: this.languageService.t('redemptions.columns.total'), align: 'right', format: (v) => formatCash(v) },
    { key: 'notes', header: this.languageService.t('redemptions.columns.notes'), format: (v) => (v as string) || '—' },
  ]);

  protected readonly actions = computed<TableAction<Redemption>[]>(() =>
    this.canManage()
      ? [{ label: this.languageService.t('redemptions.void'), icon: 'void', variant: 'danger', onClick: (row) => this.confirmVoid(row) }]
      : []
  );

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
      const result = await this.redemptionService.list(this.pageNumber(), this.pageSize(), this.currentFilters);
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

  protected openForm(): void {
    const ref = this.dialogService.open<boolean, RedemptionFormDialogData, RedemptionFormDialog>(RedemptionFormDialog, {
      data: { campaignId: this.currentFilters.campaignId ?? this.campaignContext.defaultCampaignId() },
    });
    ref.closed.subscribe((saved) => {
      if (saved) {
        void this.load();
      }
    });
  }

  private confirmVoid(row: Redemption): void {
    const ref = this.dialogService.open<boolean, ConfirmDialogData, ConfirmDialog>(ConfirmDialog, {
      data: {
        title: this.languageService.t('redemptions.voidConfirm.title'),
        message: this.languageService.t('redemptions.voidConfirm.message', {
          prize: row.prizeName ?? '',
          name: row.canvasserName ?? '',
          total: formatCash(row.total),
        }),
        confirmLabel: this.languageService.t('redemptions.void'),
      },
    });
    ref.closed.subscribe(async (confirmed) => {
      if (!confirmed) return;
      try {
        await this.redemptionService.delete(row.redemptionId);
        this.toastService.success(this.languageService.t('redemptions.voidConfirm.success'));
        void this.load();
      } catch (error) {
        this.toastService.error(this.languageService.t('redemptions.voidConfirm.error'), apiErrorMessage(error));
      }
    });
  }
}
