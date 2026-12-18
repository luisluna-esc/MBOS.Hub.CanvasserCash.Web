import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { CampaignContextService } from '../../../../core/campaigns/campaign-context.service';
import { DialogService } from '../../../../core/dialog/dialog.service';
import { apiErrorMessage } from '../../../../core/http/api';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { ConfirmDialog, ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { ErrorState } from '../../../../shared/components/error-state/error-state';
import { FilterField, Filters, FilterValues } from '../../../../shared/components/filters/filters';
import { Table, TableAction, TableColumn } from '../../../../shared/components/table/table';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { TeamFormDialog, TeamFormDialogData } from '../team-form-dialog/team-form-dialog';
import { Team, TeamFilters } from '../team.models';
import { TeamService } from '../team.service';

@Component({
  selector: 'app-teams-list',
  imports: [Filters, Table, ErrorState, TranslatePipe],
  templateUrl: './teams-list.html',
})
export class TeamsList {
  private readonly teamService = inject(TeamService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly dialogService = inject(DialogService);
  private readonly languageService = inject(LanguageService);
  private readonly toastService = inject(ToastService);

  protected readonly rows = signal<Team[]>([]);
  protected readonly totalRecords = signal(0);
  protected readonly pageNumber = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly errorCode = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly ready = signal(false);
  protected readonly initialFilters = signal<FilterValues>({});

  private currentFilters: TeamFilters = {};

  protected readonly filterFields = computed<FilterField[]>(() => [
    {
      key: 'campaignId',
      label: this.languageService.t('common.campaign'),
      type: 'select',
      options: this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name })),
    },
    { key: 'searchCriteria', label: this.languageService.t('teams.filters.search'), type: 'text' },
  ]);

  protected readonly columns = computed<TableColumn<Team>[]>(() => [
    { key: 'name', header: this.languageService.t('teams.columns.name') },
    { key: 'campaignName', header: this.languageService.t('common.campaign') },
    { key: 'leaderNames', header: this.languageService.t('teams.columns.leader'), format: (v) => (v as string) || '—' },
    { key: 'canvasserCount', header: this.languageService.t('teams.columns.members'), align: 'right' },
    {
      key: 'isActive',
      header: this.languageService.t('common.status'),
      align: 'center',
      format: (v) => this.languageService.t(v ? 'common.active' : 'common.inactive'),
    },
  ]);

  protected readonly actions = computed<TableAction<Team>[]>(() => [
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
    this.ready.set(true);
    void this.load();
  }

  private async load(): Promise<void> {
    this.errorCode.set(null);
    this.loading.set(true);
    try {
      const result = await this.teamService.list(this.pageNumber(), this.pageSize(), this.currentFilters);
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
      campaignId: values['campaignId'] ? Number(values['campaignId']) : undefined,
      searchCriteria: values['searchCriteria'] ?? undefined,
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

  protected openForm(team: Team | null): void {
    const ref = this.dialogService.open<boolean, TeamFormDialogData, TeamFormDialog>(TeamFormDialog, {
      data: { team, campaignId: this.currentFilters.campaignId ?? this.campaignContext.defaultCampaignId() },
    });
    ref.closed.subscribe((saved) => {
      if (saved) {
        void this.load();
      }
    });
  }

  private confirmDelete(row: Team): void {
    const ref = this.dialogService.open<boolean, ConfirmDialogData, ConfirmDialog>(ConfirmDialog, {
      data: {
        title: this.languageService.t('teams.delete.title'),
        message: this.languageService.t('teams.delete.message', { name: row.name }),
        confirmLabel: this.languageService.t('common.delete'),
      },
    });
    ref.closed.subscribe(async (confirmed) => {
      if (!confirmed) return;
      try {
        await this.teamService.delete(row.teamId);
        this.toastService.success(this.languageService.t('teams.delete.success'));
        void this.load();
      } catch (error) {
        this.toastService.error(this.languageService.t('teams.delete.error'), apiErrorMessage(error));
      }
    });
  }
}
