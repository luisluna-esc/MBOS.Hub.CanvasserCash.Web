import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { CampaignContextService } from '../../../../core/campaigns/campaign-context.service';
import { CatalogItem } from '../../../../core/catalogs/catalog.models';
import { CatalogService } from '../../../../core/catalogs/catalog.service';
import { apiErrorMessage } from '../../../../core/http/api';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { Checkbox } from '../../../../shared/components/checkbox/checkbox';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { Input as AppInput } from '../../../../shared/components/input/input';
import { Select, SelectOption } from '../../../../shared/components/select/select';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { Team, TeamRequest } from '../team.models';
import { TeamService } from '../team.service';

export interface TeamFormDialogData {
  team: Team | null;
  campaignId: number | null;
}

@Component({
  selector: 'app-team-form-dialog',
  imports: [ReactiveFormsModule, FormsModule, Dialog, AppInput, Select, Checkbox, TranslatePipe],
  templateUrl: './team-form-dialog.html',
})
export class TeamFormDialog {
  private readonly data = inject<TeamFormDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<boolean, TeamFormDialog>);
  private readonly catalogService = inject(CatalogService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly teamService = inject(TeamService);
  private readonly toastService = inject(ToastService);
  private readonly languageService = inject(LanguageService);

  protected readonly saving = signal(false);
  protected readonly isEdit = !!this.data.team;
  protected readonly users = signal<CatalogItem[]>([]);
  /** Líderes marcados (un equipo puede tener varios). */
  protected readonly leaderIds = signal(new Set<number>(this.data.team?.leaderUserIds ?? []));

  protected readonly campaignOptions = computed<SelectOption[]>(() =>
    this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name }))
  );

  protected readonly form = new FormGroup({
    campaignId: new FormControl(String(this.data.team?.campaignId ?? this.data.campaignId ?? ''), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    name: new FormControl(this.data.team?.name ?? '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    isActive: new FormControl(this.data.team?.isActive ?? true, { nonNullable: true }),
  });

  private readonly formInvalid = toSignal(
    this.form.statusChanges.pipe(startWith(this.form.status), map((s) => s !== 'VALID'), takeUntilDestroyed()),
    { initialValue: false }
  );
  protected readonly saveDisabled = computed(() => this.formInvalid() || this.saving());

  constructor() {
    void this.campaignContext.load();
    this.catalogService.getUsers().then((u) => this.users.set(u), () => this.users.set([]));
  }

  protected async onSave(): Promise<void> {
    if (this.saveDisabled()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const request: TeamRequest = {
      teamId: this.data.team?.teamId ?? 0,
      campaignId: Number(raw.campaignId),
      name: raw.name.trim(),
      leaderUserIds: [...this.leaderIds()],
      isActive: raw.isActive,
    };
    try {
      if (this.isEdit) {
        await this.teamService.update(request.teamId, request);
      } else {
        await this.teamService.create(request);
      }
      this.toastService.success(this.languageService.t('teams.form.success'));
      this.dialogRef.close(true);
    } catch (error) {
      this.toastService.error(this.languageService.t('teams.form.error'), apiErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected toggleLeader(userId: number, checked: boolean): void {
    const next = new Set(this.leaderIds());
    if (checked) {
      next.add(userId);
    } else {
      next.delete(userId);
    }
    this.leaderIds.set(next);
  }

  protected onCancel(): void {
    this.dialogRef.close(false);
  }
}
