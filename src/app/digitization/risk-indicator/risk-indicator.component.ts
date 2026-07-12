import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { AiApiService } from '../services/ai-api.service';

@Component({
  selector: 'mifosx-risk-indicator',
  standalone: false,
  templateUrl: './risk-indicator.component.html',
  styleUrls: ['./risk-indicator.component.scss']
})
export class RiskIndicatorComponent implements OnInit {
  docs: any[] = [];
  selected: string = '';
  loading: boolean = false;
  risk: any = null;
  error: string = '';

  constructor(private aiApi: AiApiService, private cdr: ChangeDetectorRef) {}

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
  }

  analyze(): void {
    if (!this.selected) return;
    this.loading = true;
    this.error = '';
    
    this.aiApi.getRiskScore(this.selected).subscribe({
      next: (data) => {
        this.risk = data;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.error = err.message || 'Analysis failed';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  getGaugeColor(score: number): string {
    if (score < 30) return '#10b981'; // Green
    if (score < 60) return '#f59e0b'; // Amber
    return '#ef4444'; // Red
  }

  getRiskColor(level: string): string {
    if (level === 'Low') return '#10b981';
    if (level === 'Medium') return '#f59e0b';
    if (level === 'High') return '#ef4444';
    return '#94a3b8'; // Gray
  }
}
