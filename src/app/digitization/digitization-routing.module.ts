import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { Route } from '../core/route/route.service';

import { PaperDigitizationComponent } from './paper-digitization/paper-digitization.component';
import { ReportTemplatesComponent } from './report-templates/report-templates.component';
import { RiskIndicatorComponent } from './risk-indicator/risk-indicator.component';
import { UserDataComponent } from './user-data/user-data.component';
import { AiChatbotComponent } from './ai-chatbot/ai-chatbot.component';
import { MigrationApprovalComponent } from './migration-approval/migration-approval.component';
import { DigitizationComponent } from './digitization.component';
import { DigitizationDashboardComponent } from './digitization-dashboard/digitization-dashboard.component';

const routes: Routes = [
  Route.withShell([
    {
      path: '',
      component: DigitizationComponent,
      data: { title: 'Digitization', breadcrumb: 'Digitization' },
      children: [
        { path: '', component: DigitizationDashboardComponent },
        { path: 'paper-digitization', component: PaperDigitizationComponent, data: { title: 'Paper Digitization', breadcrumb: 'Paper Digitization' } },
        { path: 'report-templates', component: ReportTemplatesComponent, data: { title: 'Report Templates', breadcrumb: 'Report Templates' } },
        { path: 'risk-indicator', component: RiskIndicatorComponent, data: { title: 'Risk Indicator', breadcrumb: 'Risk Indicator' } },
        { path: 'user-data', component: UserDataComponent, data: { title: 'User Data Extraction', breadcrumb: 'User Data' } },
        { path: 'ai-chatbot', component: AiChatbotComponent, data: { title: 'AI Chatbot', breadcrumb: 'AI Chatbot' } },
        { path: 'migration-approval', component: MigrationApprovalComponent, data: { title: 'Data Migration', breadcrumb: 'Data Migration' } }
      ]
    }
  ])
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DigitizationRoutingModule { }
