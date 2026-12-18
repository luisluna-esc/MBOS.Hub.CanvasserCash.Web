import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { CampaignContextService } from '../../../core/campaigns/campaign-context.service';
import { formatCash, formatQuantity } from '../../../core/format/cash';
import { LanguageService } from '../../../core/i18n/language.service';
import { BarChart, BarChartItem } from '../../../shared/components/bar-chart/bar-chart';
import { ErrorState } from '../../../shared/components/error-state/error-state';
import { Icon } from '../../../shared/components/icon/icon';
import { Select, SelectOption } from '../../../shared/components/select/select';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Dashboard } from '../../accounts/account.models';
import { AccountService } from '../../accounts/account.service';
import { PODIUM_COLORS } from '../../ranking/ranking';

/** Rol activo y la clave de su descripción en el inicio (home.roles.*). */
const ROLE_KEYS: Record<string, { key: string; icon: string }> = {
  'M-BOS': { key: 'mbos', icon: 'admin' },
  Administrador: { key: 'admin', icon: 'settings' },
  'Lider de Equipo': { key: 'leader', icon: 'team' },
};

@Component({
  selector: 'app-home',
  imports: [FormsModule, TranslatePipe, Icon, ErrorState, Skeleton, BarChart, Select],
  templateUrl: './home.html',
})
export class Home {
  private readonly authService = inject(AuthService);
  private readonly accountService = inject(AccountService);
  private readonly campaignContext = inject(CampaignContextService);
  private readonly languageService = inject(LanguageService);

  protected readonly formatCash = formatCash;
  protected readonly formatQuantity = formatQuantity;

  /** Se saluda con el nombre real: el username muchas veces es el mismo correo. */
  protected readonly username = computed(() => {
    const session = this.authService.session();
    return session?.fullName || session?.username || '';
  });

  protected readonly activeRole = computed(() => this.authService.activeRole() ?? '');
  protected readonly roleInfo = computed(() => {
    const role = ROLE_KEYS[this.activeRole()];
    if (!role) {
      return null;
    }
    const tasks: string[] = [];
    for (let i = 0; i < 10; i++) {
      const taskKey = `home.roles.${role.key}.tasks.${i}`;
      const text = this.languageService.t(taskKey);
      if (text === taskKey) {
        break;
      }
      tasks.push(text);
    }
    return { summary: `home.roles.${role.key}.summary`, icon: role.icon, tasks };
  });

  protected readonly campaignOptions = computed<SelectOption[]>(() =>
    this.campaignContext.campaigns().map((c) => ({ value: String(c.id), label: c.name }))
  );
  protected readonly campaignId = signal<string | null>(null);

  protected readonly data = signal<Dashboard | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorCode = signal<number | null>(null);

  protected readonly teamItems = computed<BarChartItem[]>(() =>
    (this.data()?.teams ?? []).map((t, i) => ({
      label: t.teamName,
      value: t.totalEarned,
      colorClass: PODIUM_COLORS[i] ?? 'bg-primary',
    }))
  );

  /** ColporCash ganados por día (últimos 30 días con reportes). */
  protected readonly dailyItems = computed<BarChartItem[]>(() =>
    (this.data()?.daily ?? []).map((d) => ({ label: this.shortDate(d.date), value: d.earned, colorClass: 'bg-chart-2' }))
  );

  constructor() {
    void this.init();
  }

  private async init(): Promise<void> {
    await this.campaignContext.load();
    const id = this.campaignContext.defaultCampaignId();
    this.campaignId.set(id ? String(id) : null);
    void this.load();
  }

  protected onCampaignChange(value: string | null): void {
    this.campaignId.set(value);
    void this.load();
  }

  private async load(): Promise<void> {
    this.errorCode.set(null);
    this.loading.set(true);
    try {
      const campaignId = this.campaignId();
      this.data.set(await this.accountService.dashboard(campaignId ? { campaignId: Number(campaignId) } : {}));
    } catch (error) {
      this.errorCode.set(error instanceof HttpErrorResponse ? error.status : 500);
    } finally {
      this.loading.set(false);
    }
  }

  /** "2026-12-05" → "05/12" (fecha de calendario: no se pasa por Date para no correrla de día). */
  private shortDate(value: string): string {
    const [, month, day] = value.split('-');
    return `${day}/${month}`;
  }
}
