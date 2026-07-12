import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { BaseChartDirective } from 'ng2-charts';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';

import { SharedModule } from '../shared/shared.module';
import { DigitizationRoutingModule } from './digitization-routing.module';

import { DigitizationComponent } from './digitization.component';
import { DigitizationDashboardComponent } from './digitization-dashboard/digitization-dashboard.component';
import { PaperDigitizationComponent } from './paper-digitization/paper-digitization.component';
import { ReportTemplatesComponent } from './report-templates/report-templates.component';
import { SystemMigrationComponent } from './system-migration/system-migration.component';
import { RiskIndicatorComponent } from './risk-indicator/risk-indicator.component';
import { UserDataComponent } from './user-data/user-data.component';
import { AiChatbotComponent } from './ai-chatbot/ai-chatbot.component';

@NgModule({
  declarations: [
    DigitizationComponent,
    DigitizationDashboardComponent,
    PaperDigitizationComponent,
    ReportTemplatesComponent,
    SystemMigrationComponent,
    RiskIndicatorComponent,
    UserDataComponent,
    AiChatbotComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    SharedModule,
    DigitizationRoutingModule,
    DragDropModule,
    BaseChartDirective
  ],
  providers: [
    provideCharts(withDefaultRegisterables())
  ]
})
export class DigitizationModule { }
