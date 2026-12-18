import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/dashboard/home/home').then((m) => m.Home),
      },
      {
        path: 'daily-reports',
        loadComponent: () =>
          import('./features/daily-reports/daily-reports-list/daily-reports-list').then((m) => m.DailyReportsList),
      },
      {
        path: 'accounts',
        loadComponent: () => import('./features/accounts/accounts-list/accounts-list').then((m) => m.AccountsList),
      },
      {
        path: 'ranking',
        loadComponent: () => import('./features/ranking/ranking').then((m) => m.Ranking),
      },
      {
        path: 'redemptions',
        loadComponent: () =>
          import('./features/redemptions/redemptions-list/redemptions-list').then((m) => m.RedemptionsList),
      },
      {
        path: 'catalogs/prizes',
        loadComponent: () => import('./features/catalogs/prizes/prizes-list/prizes-list').then((m) => m.PrizesList),
      },
      {
        path: 'catalogs/campaigns',
        loadComponent: () =>
          import('./features/catalogs/campaigns/campaigns-list/campaigns-list').then((m) => m.CampaignsList),
      },
      {
        path: 'catalogs/teams',
        loadComponent: () => import('./features/catalogs/teams/teams-list/teams-list').then((m) => m.TeamsList),
      },
      {
        path: 'catalogs/canvassers',
        loadComponent: () =>
          import('./features/catalogs/canvassers/canvassers-list/canvassers-list').then((m) => m.CanvassersList),
      },
      {
        path: 'admin/roles',
        loadComponent: () => import('./features/admin/roles/roles-list/roles-list').then((m) => m.RolesList),
      },
      {
        path: 'admin/permissions',
        loadComponent: () =>
          import('./features/admin/permissions/permissions-list/permissions-list').then((m) => m.PermissionsList),
      },
      {
        path: 'admin/users',
        loadComponent: () => import('./features/admin/users/users-list/users-list').then((m) => m.UsersList),
      },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./shared/components/error-state/error-state').then((m) => m.ErrorState),
    data: { code: 404 },
  },
];
