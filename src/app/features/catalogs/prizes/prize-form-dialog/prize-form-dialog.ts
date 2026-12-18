import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { CampaignContextService } from '../../../../core/campaigns/campaign-context.service';
import { apiErrorMessage } from '../../../../core/http/api';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ToastService } from '../../../../core/toast/toast.service';
import { Checkbox } from '../../../../shared/components/checkbox/checkbox';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { Input as AppInput } from '../../../../shared/components/input/input';
import { Select, SelectOption } from '../../../../shared/components/select/select';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { Prize, PrizeRequest } from '../prize.models';
import { PrizeService } from '../prize.service';

export interface PrizeFormDialogData {
  prize: Prize | null;
  campaignId: number | null;
}

@Component({
  selector: 'app-prize-form-dialog',
  imports: [ReactiveFormsModule, Dialog, AppInput, Select, Checkbox, TranslatePipe],
  templateUrl: './prize-form-dialog.html',
})
export class PrizeFormDialog {
  private readonly data = inject<PrizeFormDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<boolean, PrizeFormDialog>);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly prizeService = inject(PrizeService);
  private readonly toastService = inject(ToastService);
  private readonly languageService = inject(LanguageService);

  protected readonly saving = signal(false);
  protected readonly isEdit = !!this.data.prize;
  private readonly prize = this.data.prize;

  protected readonly campaignOptions = computed<SelectOption[]>(() =>
    this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name }))
  );

  protected readonly form = new FormGroup({
    campaignId: new FormControl(String(this.prize?.campaignId ?? this.data.campaignId ?? ''), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    name: new FormControl(this.prize?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
    description: new FormControl(this.prize?.description ?? '', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    price: new FormControl(this.prize ? String(this.prize.price) : '', { nonNullable: true, validators: [Validators.required] }),
    stock: new FormControl(this.prize?.stock !== null && this.prize?.stock !== undefined ? String(this.prize.stock) : '', {
      nonNullable: true,
    }),
    isActive: new FormControl(this.prize?.isActive ?? true, { nonNullable: true }),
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
  }

  protected async onSave(): Promise<void> {
    if (this.saveDisabled()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const request: PrizeRequest = {
      prizeId: this.prize?.prizeId ?? 0,
      campaignId: Number(raw.campaignId),
      name: raw.name.trim(),
      description: raw.description.trim() || null,
      price: Number(raw.price) || 0,
      stock: raw.stock === '' ? null : Number(raw.stock),
      isActive: raw.isActive,
    };
    try {
      if (this.isEdit) {
        await this.prizeService.update(request.prizeId, request);
      } else {
        await this.prizeService.create(request);
      }
      this.toastService.success(this.languageService.t('prizes.form.success'));
      this.dialogRef.close(true);
    } catch (error) {
      this.toastService.error(this.languageService.t('prizes.form.error'), apiErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected onCancel(): void {
    this.dialogRef.close(false);
  }
}
