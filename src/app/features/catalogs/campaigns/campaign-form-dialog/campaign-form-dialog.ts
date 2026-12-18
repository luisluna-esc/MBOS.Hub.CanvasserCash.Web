import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { localDateIso } from '../../../../core/dates/calendar-date';
import { apiErrorMessage } from '../../../../core/http/api';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { Checkbox } from '../../../../shared/components/checkbox/checkbox';
import { DatePicker } from '../../../../shared/components/date-picker/date-picker';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { Input as AppInput } from '../../../../shared/components/input/input';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { Campaign, CampaignRequest } from '../campaign.models';
import { CampaignService } from '../campaign.service';

export interface CampaignFormDialogData {
  campaign: Campaign | null;
}

/** Valores de la hoja "Configuracion" del Excel, como punto de partida de una campaña nueva. */
const DEFAULT_VALUES = { hour: '10', presentation: '15', book: '50', bonus: '100', goal: '30 presentaciones / 10 horas de trabajo' };

@Component({
  selector: 'app-campaign-form-dialog',
  imports: [ReactiveFormsModule, Dialog, AppInput, DatePicker, Checkbox, TranslatePipe],
  templateUrl: './campaign-form-dialog.html',
})
export class CampaignFormDialog {
  private readonly data = inject<CampaignFormDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<boolean, CampaignFormDialog>);
  private readonly campaignService = inject(CampaignService);
  private readonly toastService = inject(ToastService);
  private readonly languageService = inject(LanguageService);

  protected readonly saving = signal(false);
  protected readonly isEdit = !!this.data.campaign;
  private readonly c = this.data.campaign;

  protected readonly form = new FormGroup({
    name: new FormControl(this.c?.name ?? '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(150)] }),
    startDate: new FormControl(this.c?.startDate ?? localDateIso(), { nonNullable: true, validators: [Validators.required] }),
    endDate: new FormControl(this.c?.endDate ?? '', { nonNullable: true }),
    hourValue: new FormControl(String(this.c?.hourValue ?? DEFAULT_VALUES.hour), { nonNullable: true, validators: [Validators.required] }),
    presentationValue: new FormControl(String(this.c?.presentationValue ?? DEFAULT_VALUES.presentation), { nonNullable: true, validators: [Validators.required] }),
    bookValue: new FormControl(String(this.c?.bookValue ?? DEFAULT_VALUES.book), { nonNullable: true, validators: [Validators.required] }),
    bonusValue: new FormControl(String(this.c?.bonusValue ?? DEFAULT_VALUES.bonus), { nonNullable: true, validators: [Validators.required] }),
    bonusGoal: new FormControl(this.c?.bonusGoal ?? (this.c ? '' : DEFAULT_VALUES.goal), { nonNullable: true, validators: [Validators.maxLength(255)] }),
    isActive: new FormControl(this.c?.isActive ?? true, { nonNullable: true }),
  });

  private readonly formInvalid = toSignal(
    this.form.statusChanges.pipe(startWith(this.form.status), map((s) => s !== 'VALID'), takeUntilDestroyed()),
    { initialValue: false }
  );

  protected readonly saveDisabled = computed(() => this.formInvalid() || this.saving());

  protected async onSave(): Promise<void> {
    if (this.saveDisabled()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const request: CampaignRequest = {
      campaignId: this.c?.campaignId ?? 0,
      name: raw.name.trim(),
      startDate: raw.startDate,
      endDate: raw.endDate || null,
      hourValue: Number(raw.hourValue) || 0,
      presentationValue: Number(raw.presentationValue) || 0,
      bookValue: Number(raw.bookValue) || 0,
      bonusValue: Number(raw.bonusValue) || 0,
      bonusGoal: raw.bonusGoal.trim() || null,
      isActive: raw.isActive,
    };

    try {
      const response = this.isEdit
        ? await this.campaignService.update(request.campaignId, request)
        : await this.campaignService.create(request);
      this.toastService.success(this.languageService.t('campaigns.form.success'), response.messages?.[0]?.description);
      this.dialogRef.close(true);
    } catch (error) {
      this.toastService.error(this.languageService.t('campaigns.form.error'), apiErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected onCancel(): void {
    this.dialogRef.close(false);
  }
}
