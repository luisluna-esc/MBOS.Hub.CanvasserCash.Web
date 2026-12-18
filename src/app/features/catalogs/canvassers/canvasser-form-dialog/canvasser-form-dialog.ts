import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { CampaignContextService } from '../../../../core/campaigns/campaign-context.service';
import { CatalogService, TeamItem } from '../../../../core/catalogs/catalog.service';
import { apiErrorMessage } from '../../../../core/http/api';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { Checkbox } from '../../../../shared/components/checkbox/checkbox';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { Input as AppInput } from '../../../../shared/components/input/input';
import { Select, SelectOption } from '../../../../shared/components/select/select';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { Canvasser, CanvasserRequest } from '../canvasser.models';
import { CanvasserService } from '../canvasser.service';

export interface CanvasserFormDialogData {
  canvasser: Canvasser | null;
  campaignId: number | null;
  teamId: number | null;
}

@Component({
  selector: 'app-canvasser-form-dialog',
  imports: [ReactiveFormsModule, Dialog, AppInput, Select, Checkbox, TranslatePipe],
  templateUrl: './canvasser-form-dialog.html',
})
export class CanvasserFormDialog {
  private readonly data = inject<CanvasserFormDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<boolean, CanvasserFormDialog>);
  private readonly catalogService = inject(CatalogService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly canvasserService = inject(CanvasserService);
  private readonly toastService = inject(ToastService);
  private readonly languageService = inject(LanguageService);

  protected readonly saving = signal(false);
  protected readonly isEdit = !!this.data.canvasser;
  private readonly teams = signal<TeamItem[]>([]);

  protected readonly campaignOptions = computed<SelectOption[]>(() =>
    this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name }))
  );
  protected readonly teamOptions = computed<SelectOption[]>(() =>
    this.teams().map((t) => ({ value: String(t.id), label: t.name }))
  );

  protected readonly form = new FormGroup({
    campaignId: new FormControl(this.data.campaignId ? String(this.data.campaignId) : '', { nonNullable: true }),
    teamId: new FormControl(String(this.data.canvasser?.teamId ?? this.data.teamId ?? ''), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    fullName: new FormControl(this.data.canvasser?.fullName ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
    documentNumber: new FormControl(this.data.canvasser?.documentNumber ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(30)],
    }),
    phone: new FormControl(this.data.canvasser?.phone ?? '', { nonNullable: true, validators: [Validators.maxLength(30)] }),
    isActive: new FormControl(this.data.canvasser?.isActive ?? true, { nonNullable: true }),
  });

  private readonly formInvalid = toSignal(
    this.form.statusChanges.pipe(
      startWith(this.form.status),
      map((s) => s !== 'VALID'),
      takeUntilDestroyed()
    ),
    { initialValue: false }
  );
  protected readonly saveDisabled = computed(() => this.formInvalid() || this.saving());

  constructor() {
    void this.campaignContext.load();
    void this.loadTeams(this.data.campaignId);
    this.form.controls.campaignId.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      this.form.controls.teamId.setValue('');
      void this.loadTeams(value ? Number(value) : null);
    });
  }

  private async loadTeams(campaignId: number | null): Promise<void> {
    const teams = await this.catalogService.getTeams(campaignId).catch(() => []);
    this.teams.set(teams);
    // Si solo hay un equipo posible (ej. el líder ve solo el suyo), se elige solo.
    if (!this.form.controls.teamId.value && teams.length === 1) {
      this.form.controls.teamId.setValue(String(teams[0].id));
    }
  }

  protected async onSave(): Promise<void> {
    if (this.saveDisabled()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const request: CanvasserRequest = {
      canvasserId: this.data.canvasser?.canvasserId ?? 0,
      teamId: Number(raw.teamId),
      fullName: raw.fullName.trim(),
      documentNumber: raw.documentNumber.trim() || null,
      phone: raw.phone.trim() || null,
      isActive: raw.isActive,
    };
    try {
      if (this.isEdit) {
        await this.canvasserService.update(request.canvasserId, request);
      } else {
        await this.canvasserService.create(request);
      }
      this.toastService.success(this.languageService.t('canvassers.form.success'));
      this.dialogRef.close(true);
    } catch (error) {
      this.toastService.error(this.languageService.t('canvassers.form.error'), apiErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected onCancel(): void {
    this.dialogRef.close(false);
  }
}
