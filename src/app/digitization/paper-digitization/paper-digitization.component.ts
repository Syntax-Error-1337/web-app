import { Component, OnInit, AfterViewChecked, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { AiApiService } from '../services/ai-api.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'mifosx-paper-digitization',
  standalone: false,
  templateUrl: './paper-digitization.component.html',
  styleUrls: ['./paper-digitization.component.scss']
})
export class PaperDigitizationComponent implements OnInit, AfterViewChecked {
  // UI State
  file: File | null = null;
  docType: string = 'Bank Statement (Universal)';
  lang: string = 'eng';
  loading: boolean = false;
  error: string = '';
  activeTab: number = 0;
  txnSearch: string = '';
  progressStep: number = 0;
  copied: string = '';
  draftModal: any = null;

  // Data State
  result: any = null;
  predictions: any = null;
  loanRecs: any = null;
  cachedDocs: any[] = [];
  showCachedPanel: boolean = false;
  loadingCached: boolean = false;
  loadingPredictions: boolean = false;

  STEPS = ['Upload', 'OCR + AI', 'Analysis', 'Done'];

  // Charts Data
  cashFlowBarData: any = null;
  creditDebitPieData: any = null;
  balanceTimelineData: any = null;
  categoryPieData: any = null;
  categoryBarData: any = null;
  monthlyCashFlowData: any = null;
  balanceForecastData: any = null;
  expenseTrendData: any = null;

  commonOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true, position: 'bottom', labels: { color: '#94a3b8', font: { size: 11 } } } }
  };

  // Canvas refs
  @ViewChild('cashFlowBarCanvas') cashFlowBarCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('creditDebitPieCanvas') creditDebitPieCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('balanceTimelineCanvas') balanceTimelineCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('categoryPieCanvas') categoryPieCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('categoryBarCanvas') categoryBarCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('monthlyCashFlowCanvas') monthlyCashFlowCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('balanceForecastCanvas') balanceForecastCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('expenseTrendCanvas') expenseTrendCanvas!: ElementRef<HTMLCanvasElement>;

  private charts: Map<string, any> = new Map();
  private chartsRendered = false;

  constructor(
    private aiApi: AiApiService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadCachedDocsList();
  }

  ngAfterViewChecked(): void {
    if (this.cashFlowBarData && !this.chartsRendered) {
      this.renderCharts();
    }
  }

  loadCachedDocsList(): void {
    this.aiApi.getCachedDocs().subscribe({
      next: (res) => {
        if (res.documents && res.documents.length > 0) {
          this.cachedDocs = res.documents;
          this.showCachedPanel = true;
          this.cdr.detectChanges();
        }
      },
      error: () => {}
    });
  }

  loadCachedDoc(doc: any): void {
    this.loadingCached = true;
    this.error = '';
    this.result = null;
    this.predictions = null;
    this.loanRecs = null;

    this.aiApi.loadCachedDocument(doc.hash).subscribe({
      next: (data) => {
        this.result = data;
        this.activeTab = 0;
        if (data.predictions) this.predictions = data.predictions;
        if (data.loan_recommendations) this.loanRecs = data.loan_recommendations;

        this.buildCharts();

        this.showCachedPanel = false;
        this.loadingCached = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.error = 'Failed to load cached document: ' + err.message;
        this.loadingCached = false;
        this.cdr.detectChanges();
      }
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.file = file;
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.file = event.dataTransfer.files[0];
    }
  }

  triggerFileInput(): void {
    document.getElementById('fileUploadInput')?.click();
  }

  extract(): void {
    if (!this.file) return;
    this.loading = true;
    this.error = '';
    this.result = null;
    this.predictions = null;
    this.loanRecs = null;
    this.progressStep = 1;

    const fd = new FormData();
    fd.append('file', this.file);
    fd.append('doc_type', this.docType);
    fd.append('lang', this.lang);

    this.progressStep = 2;

    this.aiApi.extractDocument(fd).subscribe({
      next: (data) => {
        this.progressStep = 3;
        this.result = data;
        this.activeTab = 0;

        if (data.predictions) this.predictions = data.predictions;
        if (data.loan_recommendations) this.loanRecs = data.loan_recommendations;

        if (data.hash && data.bank_metrics && !data.predictions) {
          this.loadingPredictions = true;
          this.aiApi.getPredictions(data.hash).subscribe({
            next: (preds) => {
              this.predictions = preds;
              this.buildCharts();
              this.loadingPredictions = false;
              this.cdr.detectChanges();
              setTimeout(() => this.renderCharts(), 100);
            },
            error: () => {
              this.loadingPredictions = false;
              this.cdr.detectChanges();
            }
          });

          this.aiApi.getLoanRecommendations(data.hash).subscribe({
            next: (recs) => {
              this.loanRecs = recs;
              this.cdr.detectChanges();
            },
            error: () => {}
          });
        }

        this.buildCharts();

        this.progressStep = 4;
        this.loadCachedDocsList();
        this.loading = false;
        this.cdr.detectChanges();
        setTimeout(() => {
          this.renderCharts();
          this.progressStep = 0;
        }, 100);
      },
      error: (err) => {
        this.error = err.message || 'An error occurred during extraction';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  buildCharts(): void {
    this.chartsRendered = false;
    const bm = this.result?.bank_metrics;
    const preds = this.predictions;

    if (bm) {
      this.cashFlowBarData = {
        labels: ['Credits', 'Debits', 'Net Flow'],
        datasets: [{
          data: [bm.total_credits || 0, bm.total_debits || 0, bm.net_flow || 0],
          backgroundColor: ['#10b981', '#ef4444', '#3b82f6'],
          borderRadius: 6
        }]
      };

      this.creditDebitPieData = {
        labels: ['Credits', 'Debits'],
        datasets: [{
          data: [bm.total_credits || 1, bm.total_debits || 1],
          backgroundColor: ['#10b981', '#ef4444'],
          borderWidth: 0
        }]
      };

      if (bm.balance_timeline?.length > 1) {
        this.balanceTimelineData = {
          labels: bm.balance_timeline.map((d: any) => d.date),
          datasets: [{
            label: 'Balance',
            data: bm.balance_timeline.map((d: any) => d.balance),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.2)',
            fill: true,
            tension: 0.4
          }]
        };
      }

      if (bm.category_breakdown?.length > 0) {
        const catLabels = bm.category_breakdown.map((c: any) => c.category);
        const catData = bm.category_breakdown.map((c: any) => c.amount);
        const bgColors = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];

        this.categoryPieData = {
          labels: catLabels,
          datasets: [{ data: catData, backgroundColor: bgColors, borderWidth: 0 }]
        };

        this.categoryBarData = {
          labels: catLabels,
          datasets: [{ data: catData, backgroundColor: bgColors, borderRadius: 4 }]
        };
      }

      if (bm.monthly_cash_flow?.length > 0) {
        this.monthlyCashFlowData = {
          labels: bm.monthly_cash_flow.map((m: any) => m.month),
          datasets: [
            { label: 'Credits', data: bm.monthly_cash_flow.map((m: any) => m.credits), backgroundColor: '#10b981', borderRadius: 4 },
            { label: 'Debits', data: bm.monthly_cash_flow.map((m: any) => m.debits), backgroundColor: '#ef4444', borderRadius: 4 },
            { label: 'Net Flow', data: bm.monthly_cash_flow.map((m: any) => m.net), backgroundColor: '#3b82f6', borderRadius: 4 }
          ]
        };
      }
    }

    if (preds) {
      if (preds.balance_forecast?.forecast?.length > 0) {
        const hist = (preds.balance_forecast.historical || []).map((h: any) => ({ date: h.date, val: h.balance }));
        const fore = (preds.balance_forecast.forecast || []).map((f: any) => ({ date: f.date || f.month, val: f.predicted_balance }));

        this.balanceForecastData = {
          labels: [...hist, ...fore].map((d: any) => d.date),
          datasets: [
            {
              label: 'Historical',
              data: [...hist.map((h: any) => h.val), ...fore.map((): any => null)],
              borderColor: '#1e293b',
              tension: 0.4
            },
            {
              label: 'Forecast',
              data: [...hist.map((): any => null), ...fore.map((f: any) => f.val)],
              borderColor: '#3b82f6',
              borderDash: [5, 5],
              tension: 0.4
            }
          ]
        };
      }

      if (preds.expense_trend?.monthly_expenses?.length > 0) {
        this.expenseTrendData = {
          labels: preds.expense_trend.monthly_expenses.map((e: any) => e.month),
          datasets: [{
            label: 'Monthly Expense',
            data: preds.expense_trend.monthly_expenses.map((e: any) => e.expense),
            backgroundColor: '#8b5cf6',
            borderRadius: 4
          }]
        };
      }
    }
  }

  private renderCharts(): void {
    this.destroyCharts();

    this.createChart('cashFlowBar', this.cashFlowBarCanvas, 'bar', this.cashFlowBarData);
    this.createChart('creditDebitPie', this.creditDebitPieCanvas, 'pie', this.creditDebitPieData);
    this.createChart('balanceTimeline', this.balanceTimelineCanvas, 'line', this.balanceTimelineData);
    this.createChart('categoryPie', this.categoryPieCanvas, 'pie', this.categoryPieData);
    this.createChart('categoryBar', this.categoryBarCanvas, 'bar', this.categoryBarData);
    this.createChart('monthlyCashFlow', this.monthlyCashFlowCanvas, 'bar', this.monthlyCashFlowData);
    this.createChart('balanceForecast', this.balanceForecastCanvas, 'line', this.balanceForecastData);
    this.createChart('expenseTrend', this.expenseTrendCanvas, 'bar', this.expenseTrendData);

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

  handleDraft(product: any): void {
    this.aiApi.saveDraft(this.result.hash, { product_id: product.id, amount: product.max_safe_amount }).subscribe({
      next: (res) => this.draftModal = res,
      error: (err) => alert('Draft failed: ' + err.message)
    });
  }

  downloadJson(): void {
    if (!this.result?.extracted_fields) return;
    const blob = new Blob([JSON.stringify(this.result.extracted_fields, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'extracted_data.json';
    a.click();
  }

  copyToClipboard(text: string, id: string): void {
    navigator.clipboard.writeText(text).then(() => {
      this.copied = id;
      setTimeout(() => this.copied = '', 2000);
    });
  }

  flattenFields(obj: any, prefix: string = ''): any[] {
    const rows: any[] = [];
    if (!obj || typeof obj !== 'object') return rows;
    for (const [key, val] of Object.entries(obj)) {
      if (['raw_response', 'parse_error', 'note', 'demo_mode', 'transactions'].includes(key)) continue;
      const label = (prefix ? `${prefix} › ` : '') + key.replace(/_/g, ' ');

      if (val && typeof val === 'object' && !Array.isArray(val)) {
        rows.push(...this.flattenFields(val, label));
      } else if (Array.isArray(val)) {
        rows.push({ field: label, value: val.join(', ') || '—' });
      } else {
        const strVal = String(val ?? '');
        rows.push({ field: label, value: strVal && strVal !== 'null' ? strVal : '—' });
      }
    }
    return rows;
  }

  hasExtractedData(): boolean {
    if (!this.result?.extracted_fields || typeof this.result.extracted_fields !== 'object') return false;
    return Object.keys(this.result.extracted_fields).filter(k => !['raw_response', 'parse_error', 'note', 'demo_mode'].includes(k)).length > 0;
  }

  getFilteredTxns(): any[] {
    const txns = this.result?.bank_metrics?.transactions || [];
    if (!this.txnSearch) return txns;

    const q = this.txnSearch.toLowerCase();
    return txns.filter((txn: any) => Object.values(txn).some(v => String(v).toLowerCase().includes(q)));
  }

  getCurrencySymbol(): string {
    const bm = this.result?.bank_metrics;
    return bm?.currency_symbol || bm?.metadata?.currency || bm?.detected_currency || '';
  }
}
