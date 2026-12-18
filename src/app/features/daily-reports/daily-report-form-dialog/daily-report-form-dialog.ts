import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { CampaignContextService } from '../../../core/campaigns/campaign-context.service';
import { CanvasserItem, CatalogService } from '../../../core/catalogs/catalog.service';
import { localDateIso } from '../../../core/dates/calendar-date';
import { formatCash, formatQuantity } from '../../../core/format/cash';
import { apiErrorMessage, apiMessage } from '../../../core/http/api';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/toast/toast.service';
import { Checkbox } from '../../../shared/components/checkbox/checkbox';
import { DatePicker } from '../../../shared/components/date-picker/date-picker';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { Input as AppInput } from '../../../shared/components/input/input';
import { Select, SelectOption } from '../../../shared/components/select/select';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { CampaignService } from '../../catalogs/campaigns/campaign.service';
import { CampaignValues, DailyReport, DailyReportRequest, calculateEarnedCash } from '../daily-report.models';
import { DailyReportService } from '../daily-report.service';

export interface DailyReportFormDialogData {
  report: DailyReport | null;
  campaignId: number | null;
  teamId: number | null;
}

interface BreakdownLine {
  labelKey: string;
  quantity: string;
  value: string;
  subtotal: number;
}

@Component({
  selector: 'app-daily-report-form-dialog',
  imports: [ReactiveFormsModule, Dialog, AppInput, Select, DatePicker, Checkbox, TranslatePipe],
  templateUrl: './daily-report-form-dialog.html',
})
export class DailyReportFormDialog {
  private readonly data = inject<DailyReportFormDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<boolean, DailyReportFormDialog>);
  private readonly catalogService = inject(CatalogService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly campaignService = inject(CampaignService);
  private readonly dailyReportService = inject(DailyReportService);
  private readonly toastService = inject(ToastService);
  private readonly languageService = inject(LanguageService);

  protected readonly saving = signal(false);
  protected readonly isEdit = !!this.data.report;
  protected readonly formatCash = formatCash;
  private readonly canvassers = signal<CanvasserItem[]>([]);
  private readonly campaignValues = signal<Map<number, CampaignValues>>(new Map());

  protected readonly campaignOptions = computed<SelectOption[]>(() =>
    this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name }))
  );
  protected readonly canvasserOptions = computed<SelectOption[]>(() =>
    this.canvassers().map((c) => ({ value: String(c.id), label: `${c.name} · ${c.teamName}` }))
  );

  private readonly r = this.data.report;
  protected readonly form = new FormGroup({
    campaignId: new FormControl(this.data.campaignId ? String(this.data.campaignId) : '', { nonNullable: true }),
    canvasserId: new FormControl(this.r ? String(this.r.canvasserId) : '', { nonNullable: true, validators: [Validators.required] }),
    reportDate: new FormControl(this.r?.reportDate ?? localDateIso(), { nonNullable: true, validators: [Validators.required] }),
    hours: new FormControl(this.r ? String(this.r.hours) : '', { nonNullable: true }),
    presentations: new FormControl(this.r ? String(this.r.presentations) : '', { nonNullable: true }),
    books: new FormControl(this.r ? String(this.r.books) : '', { nonNullable: true }),
    hasBonus: new FormControl(this.r?.hasBonus ?? false, { nonNullable: true }),
    notes: new FormControl(this.r?.notes ?? '', { nonNullable: true, validators: [Validators.maxLength(255)] }),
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
    { initialValue: false }
  );

  /** Valores de la campaña del colportor elegido (o de la campaña elegida, si aún no hay colportor). */
  protected readonly values = computed<CampaignValues | null>(() => {
    const value = this.formValue();
    const canvasser = this.canvassers().find((c) => String(c.id) === value.canvasserId);
    const campaignId = canvasser?.campaignId ?? (value.campaignId ? Number(value.campaignId) : null);
    return campaignId ? (this.campaignValues().get(campaignId) ?? null) : null;
  });

  /** Lo mismo que la columna "Billetes Ganados" del Excel, desglosado. */
  protected readonly breakdown = computed<BreakdownLine[]>(() => {
    const values = this.values();
    if (!values) return [];
    const v = this.formValue();
    const hours = Number(v.hours) || 0;
    const presentations = Number(v.presentations) || 0;
    const books = Number(v.books) || 0;
    const lines: BreakdownLine[] = [
      { labelKey: 'dailyReports.form.hours', quantity: formatQuantity(hours), value: formatCash(values.hourValue), subtotal: hours * values.hourValue },
      {
        labelKey: 'dailyReports.form.presentations',
        quantity: formatQuantity(presentations),
        value: formatCash(values.presentationValue),
        subtotal: presentations * values.presentationValue,
      },
      { labelKey: 'dailyReports.form.books', quantity: formatQuantity(books), value: formatCash(values.bookValue), subtotal: books * values.bookValue },
    ];
    if (v.hasBonus) {
      lines.push({ labelKey: 'dailyReports.form.bonus', quantity: '1', value: formatCash(values.bonusValue), subtotal: values.bonusValue });
    }
    return lines;
  });

  protected readonly total = computed(() => {
    const values = this.values();
    const v = this.formValue();
    return values
      ? calculateEarnedCash(values, Number(v.hours) || 0, Number(v.presentations) || 0, Number(v.books) || 0, !!v.hasBonus)
      : 0;
  });

  protected readonly hasActivity = computed(() => {
    const v = this.formValue();
    return (Number(v.hours) || 0) > 0 || (Number(v.presentations) || 0) > 0 || (Number(v.books) || 0) > 0;
  });

  protected readonly saveDisabled = computed(() => this.formInvalid() || this.saving() || !this.hasActivity());

  constructor() {
    void this.campaignContext.load();
    // Al editar se muestran los colportores del equipo del reporte; al crear, los de la campaña elegida.
    void this.loadCanvassers(this.isEdit ? null : this.data.campaignId, this.isEdit ? (this.r?.teamId ?? null) : this.data.teamId);
    this.form.controls.campaignId.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      this.form.controls.canvasserId.setValue('');
      void this.loadCanvassers(value ? Number(value) : null, null);
    });
  }

  private async loadCanvassers(campaignId: number | null, teamId: number | null): Promise<void> {
    const canvassers = await this.catalogService.getCanvassers(campaignId, teamId).catch(() => []);
    this.canvassers.set(canvassers);
    const campaignIds = new Set(canvassers.map((c) => c.campaignId));
    if (campaignId) campaignIds.add(campaignId);
    for (const id of campaignIds) {
      void this.loadCampaignValues(id);
    }
  }

  private async loadCampaignValues(campaignId: number): Promise<void> {
    if (this.campaignValues().has(campaignId)) return;
    try {
      const campaign = await this.campaignService.get(campaignId);
      this.campaignValues.update((current) => new Map(current).set(campaignId, campaign));
    } catch {
      // Sin los valores no hay vista previa; el servidor igual calcula al guardar.
    }
  }

  protected async onSave(): Promise<void> {
    if (this.saveDisabled()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const request: DailyReportRequest = {
      dailyReportId: this.r?.dailyReportId ?? 0,
      canvasserId: Number(raw.canvasserId),
      reportDate: raw.reportDate,
      hours: Number(raw.hours) || 0,
      presentations: Number(raw.presentations) || 0,
      books: Number(raw.books) || 0,
      hasBonus: raw.hasBonus,
      notes: raw.notes.trim() || null,
    };
    try {
      const response = this.isEdit
        ? await this.dailyReportService.update(request.dailyReportId, request)
        : await this.dailyReportService.create(request);
      this.toastService.success(this.languageService.t('dailyReports.form.success'), apiMessage(response));
      this.dialogRef.close(true);
    } catch (error) {
      this.toastService.error(this.languageService.t('dailyReports.form.error'), apiErrorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected onCancel(): void {
    this.dialogRef.close(false);
  }
}
