import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { CampaignContextService } from '../../../core/campaigns/campaign-context.service';
import { CanvasserItem, CatalogService, PrizeItem } from '../../../core/catalogs/catalog.service';
import { localDateIso } from '../../../core/dates/calendar-date';
import { formatCash } from '../../../core/format/cash';
import { apiErrorMessage, apiMessage } from '../../../core/http/api';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/toast/toast.service';
import { DatePicker } from '../../../shared/components/date-picker/date-picker';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { Input as AppInput } from '../../../shared/components/input/input';
import { Select, SelectOption } from '../../../shared/components/select/select';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { AccountService } from '../../accounts/account.service';
import { RedemptionRequest } from '../redemption.models';
import { RedemptionService } from '../redemption.service';

export interface RedemptionFormDialogData {
  campaignId: number | null;
}

@Component({
  selector: 'app-redemption-form-dialog',
  imports: [ReactiveFormsModule, Dialog, AppInput, Select, DatePicker, TranslatePipe],
  templateUrl: './redemption-form-dialog.html',
})
export class RedemptionFormDialog {
  private readonly data = inject<RedemptionFormDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<boolean, RedemptionFormDialog>);
  private readonly catalogService = inject(CatalogService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly accountService = inject(AccountService);
  private readonly redemptionService = inject(RedemptionService);
  private readonly toastService = inject(ToastService);
  private readonly languageService = inject(LanguageService);

  protected readonly saving = signal(false);
  protected readonly formatCash = formatCash;
  private readonly canvassers = signal<CanvasserItem[]>([]);
  protected readonly prizes = signal<PrizeItem[]>([]);
  /** Saldo del colportor elegido; null mientras no se eligió o se está consultando. */
  protected readonly balance = signal<number | null>(null);

  protected readonly campaignOptions = computed<SelectOption[]>(() =>
    this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name }))
  );
  protected readonly canvasserOptions = computed<SelectOption[]>(() =>
    this.canvassers().map((c) => ({ value: String(c.id), label: `${c.name} · ${c.teamName}` }))
  );
  protected readonly prizeOptions = computed<SelectOption[]>(() =>
    this.prizes().map((p) => ({
      value: String(p.id),
      label: `${p.name} — ${formatCash(p.price)}${p.stock !== null ? ` (${this.languageService.t('redemptions.form.left', { stock: p.stock })})` : ''}`,
    }))
  );

  protected readonly form = new FormGroup({
    campaignId: new FormControl(this.data.campaignId ? String(this.data.campaignId) : '', { nonNullable: true }),
    canvasserId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    prizeId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    quantity: new FormControl('1', { nonNullable: true, validators: [Validators.required] }),
    redemptionDate: new FormControl(localDateIso(), { nonNullable: true, validators: [Validators.required] }),
    notes: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
  });

  private readonly formValue = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly formInvalid = toSignal(
    this.form.statusChanges.pipe(
      startWith(this.form.status),
      map((s) => s !== 'VALID'),
      takeUntilDestroyed()
    ),
    { initialValue: true }
  );

  protected readonly selectedPrize = computed(() => this.prizes().find((p) => String(p.id) === this.formValue().prizeId) ?? null);
  protected readonly quantity = computed(() => Math.max(0, Math.floor(Number(this.formValue().quantity) || 0)));
  protected readonly total = computed(() => (this.selectedPrize()?.price ?? 0) * this.quantity());
  protected readonly remaining = computed(() => (this.balance() ?? 0) - this.total());
  protected readonly insufficient = computed(() => this.balance() !== null && this.total() > (this.balance() ?? 0));
  protected readonly outOfStock = computed(() => {
    const prize = this.selectedPrize();
    return !!prize && prize.stock !== null && this.quantity() > prize.stock;
  });

  protected readonly saveDisabled = computed(
    () => this.formInvalid() || this.saving() || this.quantity() < 1 || this.insufficient() || this.outOfStock()
  );

  constructor() {
    void this.campaignContext.load();
    void this.loadCampaign(this.data.campaignId);
    this.form.controls.campaignId.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      this.form.controls.canvasserId.setValue('');
      this.form.controls.prizeId.setValue('');
      void this.loadCampaign(value ? Number(value) : null);
    });
    this.form.controls.canvasserId.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      void this.loadBalance(value ? Number(value) : null);
    });
  }

  private async loadCampaign(campaignId: number | null): Promise<void> {
    const [canvassers, prizes] = await Promise.all([
      this.catalogService.getCanvassers(campaignId).catch(() => []),
      this.catalogService.getPrizes(campaignId).catch(() => []),
    ]);
    this.canvassers.set(canvassers);
    this.prizes.set(prizes);
  }

  private async loadBalance(canvasserId: number | null): Promise<void> {
    this.balance.set(null);
    if (!canvasserId) return;
    try {
      const detail = await this.accountService.detail(canvasserId);
      if (Number(this.form.controls.canvasserId.value) === canvasserId) {
        this.balance.set(detail.summary.balance);
      }
    } catch {
      // Sin saldo a la vista: el servidor igual lo valida al guardar.
    }
  }

  protected async onSave(): Promise<void> {
    if (this.saveDisabled()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const request: RedemptionRequest = {
      canvasserId: Number(raw.canvasserId),
      prizeId: Number(raw.prizeId),
      quantity: this.quantity(),
      redemptionDate: raw.redemptionDate,
      notes: raw.notes.trim() || null,
    };
    try {
      const response = await this.redemptionService.create(request);
      this.toastService.success(this.languageService.t('redemptions.form.success'), apiMessage(response));
      this.dialogRef.close(true);
    } catch (error) {
      this.toastService.error(this.languageService.t('redemptions.form.error'), apiErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected onCancel(): void {
    this.dialogRef.close(false);
  }
}
