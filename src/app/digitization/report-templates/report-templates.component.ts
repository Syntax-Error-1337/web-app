import { Component, OnInit, AfterViewChecked, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { AiApiService } from '../services/ai-api.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'mifosx-report-templates',
  standalone: false,
  templateUrl: './report-templates.component.html',
  styleUrls: ['./report-templates.component.scss']
})
export class ReportTemplatesComponent implements OnInit, AfterViewChecked {
  docs: any[] = [];
  selected: string = '';
  loading: boolean = false;
  report: any = null;
  error: string = '';

  // Pentaho
  pentahoTemplates: any[] = [];
  selectedPentaho: string = '';
  pentahoLoading: boolean = false;

  // Charts State
  expensePieData: any = null;
  incomeExpenseDonutData: any = null;
  monthlyCashFlowBarData: any = null;

  commonOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true, position: 'bottom', labels: { color: '#94a3b8', font: { size: 11 } } } }
  };

  @ViewChild('expensePieCanvas') expensePieCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('incomeExpenseDonutCanvas') incomeExpenseDonutCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('monthlyCashFlowBarCanvas') monthlyCashFlowBarCanvas!: ElementRef<HTMLCanvasElement>;

  private charts: Map<string, any> = new Map();
  private chartsRendered = false;

  constructor(
    private aiApi: AiApiService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.aiApi.getCachedDocs().subscribe({
      next: (res) => {
        if (res.documents) {
          this.docs = res.documents;
          this.cdr.detectChanges();
        }
      },
      error: () => {}
    });
    this.aiApi.getPentahoTemplates().subscribe({
      next: (res) => {
        this.pentahoTemplates = res.templates || [];
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  ngAfterViewChecked(): void {
    if (this.expensePieData && !this.chartsRendered) {
      this.renderCharts();
    }
  }

  generate(): void {
    if (!this.selected) return;
    this.loading = true;
    this.error = '';
    this.report = null;

    this.aiApi.generateReport(this.selected).subscribe({
      next: (data) => {
        this.report = data;
        this.loading = false;
        this.buildCharts();
        this.cdr.detectChanges();
        setTimeout(() => this.renderCharts(), 100);
      },
      error: (err) => {
        this.error = err.message || 'Failed to generate report';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  downloadPdf(): void {
    if (!this.report) return;
    const payload = {
      report_data: this.report.report_data,
      ai_insights: this.report.ai_insights,
      doc_type: this.report.doc_type,
      filename: this.report.filename,
      computed_scores: this.report.computed_scores,
      loan_eligibility: this.report.loan_eligibility
    };

    this.aiApi.downloadPDF(payload).subscribe({
      next: (blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `Financial_Report_${this.report.filename?.split('.')[0] || 'report'}.pdf`;
        a.click();
        URL.revokeObjectURL(a.href);
      },
      error: () => {
        this.snackBar.open('PDF download failed', 'Close', { duration: 3000 });
      }
    });
  }

  downloadJson(): void {
    if (!this.report) return;
    const blob = new Blob([JSON.stringify(this.report, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'financial_report.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  downloadPentaho(): void {
    if (!this.selectedPentaho) return;
    this.pentahoLoading = true;
    this.aiApi.generatePentahoReport({ template: this.selectedPentaho }).subscribe({
      next: (blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${this.selectedPentaho}.prpt`;
        a.click();
        URL.revokeObjectURL(a.href);
        this.pentahoLoading = false;
        this.snackBar.open('Pentaho report downloaded!', 'Done', { duration: 3000 });
      },
      error: () => {
        this.snackBar.open('Failed to generate Pentaho report', 'Close', { duration: 3000 });
        this.pentahoLoading = false;
      }
    });
  }

  downloadReportPentaho(): void {
    if (!this.report) return;
    const docType = (this.report.doc_type || '').toLowerCase();
    let template = 'client_listing';
    if (docType.includes('loan')) template = 'loan_portfolio';
    else if (docType.includes('saving') || docType.includes('bank')) template = 'savings_summary';

    this.aiApi.generatePentahoReport({ template }).subscribe({
      next: (blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${this.report.filename?.split('.')[0] || 'report'}_pentaho.prpt`;
        a.click();
        URL.revokeObjectURL(a.href);
        this.snackBar.open('Pentaho .prpt downloaded!', 'Done', { duration: 3000 });
      },
      error: () => {
        this.snackBar.open('Failed to generate Pentaho report', 'Close', { duration: 3000 });
      }
    });
  }

  getObjectKeys(obj: any): string[] {
    if (!obj) return [];
    return Object.keys(obj);
  }

  isObjectValid(obj: any): boolean {
    return obj && Object.keys(obj).length > 0 && !Object.values(obj).every(v => v === 'N/A');
  }

  getGaugeColor(score: number, invert = false): string {
    if (invert) return score < 30 ? '#10b981' : score < 60 ? '#f59e0b' : '#ef4444';
    return score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444';
  }

  getRiskColor(riskLevel: string): string {
    if (!riskLevel) return '#64748b';
    const l = riskLevel.toLowerCase();
    if (l.includes('low')) return '#10b981';
    if (l.includes('high')) return '#ef4444';
    if (l.includes('medium')) return '#f59e0b';
    return '#64748b';
  }

  getDecisionColor(decision: string): string {
    if (!decision) return '#f59e0b';
    const d = decision.toUpperCase();
    if (d.includes('APPROV')) return '#10b981';
    if (d.includes('REJECT')) return '#ef4444';
    return '#f59e0b';
  }

  buildCharts(): void {
    this.chartsRendered = false;
    if (!this.report?.chart_data) return;
    const cd = this.report.chart_data;

    if (cd.expense_categories && cd.expense_categories.length > 0) {
      this.expensePieData = {
        labels: cd.expense_categories.map((c: any) => c.name),
        datasets: [{
          data: cd.expense_categories.map((c: any) => c.value),
          backgroundColor: ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#06b6d4', '#ec4899'],
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.1)'
        }]
      };
    }

    if (cd.income_vs_expense && cd.income_vs_expense.length > 0) {
      this.incomeExpenseDonutData = {
        labels: cd.income_vs_expense.map((c: any) => c.name),
        datasets: [{
          data: cd.income_vs_expense.map((c: any) => c.value),
          backgroundColor: ['#10b981', '#ef4444', '#3b82f6'],
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.1)'
        }]
      };
    }

    if (cd.monthly_cash_flow && cd.monthly_cash_flow.length > 0) {
      this.monthlyCashFlowBarData = {
        labels: cd.monthly_cash_flow.map((m: any) => m.month),
        datasets: [
          { label: 'Income', data: cd.monthly_cash_flow.map((m: any) => m.income), backgroundColor: '#10b981', borderRadius: 4 },
          { label: 'Expenses', data: cd.monthly_cash_flow.map((m: any) => m.expenses), backgroundColor: '#ef4444', borderRadius: 4 }
        ]
      };
    }
  }

  private renderCharts(): void {
    this.destroyCharts();
    this.createChart('expensePie', this.expensePieCanvas, 'pie', this.expensePieData);
    this.createChart('incomeExpenseDonut', this.incomeExpenseDonutCanvas, 'doughnut', this.incomeExpenseDonutData);
    this.createChart('monthlyCashFlowBar', this.monthlyCashFlowBarCanvas, 'bar', this.monthlyCashFlowBarData);
    this.chartsRendered = true;
  }

  private createChart(key: string, canvasRef: ElementRef<HTMLCanvasElement> | undefined, type: any, data: any): void {
    if (!canvasRef?.nativeElement || !data) return;
    const chart = new Chart(canvasRef.nativeElement, {
      type,
      data,
      options: this.commonOptions
    });
    this.charts.set(key, chart);
  }

  private destroyCharts(): void {
    this.charts.forEach(chart => chart.destroy());
    this.charts.clear();
  }
}
