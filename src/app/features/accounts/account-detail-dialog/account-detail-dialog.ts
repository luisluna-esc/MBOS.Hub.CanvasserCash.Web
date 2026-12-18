import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { formatCalendarDate } from '../../../core/dates/calendar-date';
import { formatCash, formatQuantity } from '../../../core/format/cash';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { ErrorState } from '../../../shared/components/error-state/error-state';
import { Icon } from '../../../shared/components/icon/icon';
import { Skeleton } from '../../../shared/components/skeleton/skeleton';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { CanvasserAccountDetail } from '../account.models';
import { AccountService } from '../account.service';

export interface AccountDetailDialogData {
  canvasserId: number;
  name: string;
}

/** Estado de cuenta de un colportor: lo que ganó día a día y lo que canjeó. */
@Component({
  selector: 'app-account-detail-dialog',
  imports: [Dialog, ErrorState, Icon, Skeleton, TranslatePipe],
  templateUrl: './account-detail-dialog.html',
})
export class AccountDetailDialog {
  protected readonly data = inject<AccountDetailDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef<void, AccountDetailDialog>);
  private readonly accountService = inject(AccountService);

  protected readonly detail = signal<CanvasserAccountDetail | null>(null);
  protected readonly errorCode = signal<number | null>(null);
  protected readonly formatCash = formatCash;
  protected readonly formatQuantity = formatQuantity;
  protected readonly formatDate = formatCalendarDate;

  constructor() {
    this.accountService.detail(this.data.canvasserId).then(
      (detail) => this.detail.set(detail),
      (error) => this.errorCode.set(error instanceof HttpErrorResponse ? error.status : 500)
    );
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
