import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatListModule } from '@angular/material/list';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';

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
    ReactiveFormsModule,
    RouterModule,
    SharedModule,
    DigitizationRoutingModule,
    DragDropModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTabsModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatChipsModule,
    MatExpansionModule,
    MatListModule,
    MatTooltipModule,
    MatSnackBarModule,
    MatDividerModule
  ],
  providers: []
})
export class DigitizationModule { }
