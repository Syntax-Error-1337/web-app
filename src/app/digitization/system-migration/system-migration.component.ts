import { Component, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { Chart, registerables } from 'chart.js';
import { AiApiService } from '../services/ai-api.service';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'mifosx-system-migration',
  standalone: false,
  templateUrl: './system-migration.component.html',
  styleUrls: ['./system-migration.component.scss']
})
export class SystemMigrationComponent {
  file: File | null = null;
  uploadResult: any = null;
  mapping: any = null;
  entityType: string = 'client';
  transformResult: any = null;
  
  loading: string = '';
  error: string = '';

  constructor(
    private aiApi: AiApiService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) {
    Chart.register(...registerables);
  }

  chartInstances: { [key: string]: any } = {};

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.file = event.dataTransfer.files[0];
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.file = file;
    }
  }

  triggerFileInput(): void {
    document.getElementById('mig-file')?.click();
  }

  handleUpload(): void {
    if (!this.file) return;
    this.loading = 'upload';
    this.error = '';

    const fd = new FormData();
    fd.append('file', this.file);

    this.aiApi.uploadMigration(fd).subscribe({
      next: (data) => {
        this.uploadResult = data;
        this.mapping = null;
        this.transformResult = null;
        this.loading = '';
        this.cdr.detectChanges();
        // Wait for DOM to render canvas, then build charts
        setTimeout(() => this.buildCharts(), 100);
      },
      error: (err) => {
        this.error = err.message || 'Upload failed';
        this.loading = '';
        this.cdr.detectChanges();
      }
    });
  }

  handleMap(): void {
    if (!this.uploadResult) return;
    this.loading = 'map';
    this.error = '';

    this.aiApi.mapColumns(this.uploadResult.columns).subscribe({
      next: (data) => {
        this.mapping = data.mapping;
        this.loading = '';
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.error = err.message || 'Mapping failed';
        this.loading = '';
        this.cdr.detectChanges();
      }
    });
  }

  handleTransform(): void {
    if (!this.mapping) return;
    this.loading = 'transform';
    this.error = '';

    this.aiApi.transformData(this.uploadResult.hash, this.mapping, this.entityType).subscribe({
      next: (data) => {
        this.transformResult = data;
        this.loading = '';
      },
      error: (err) => {
        this.error = err.message || 'Transformation failed';
        this.loading = '';
      }
    });
  }

  downloadPayloads(format: string): void {
    if (!this.transformResult?.payloads) return;
    
    let blob: Blob;
    let name: string;

    if (format === 'json') {
      blob = new Blob([JSON.stringify(this.transformResult.payloads, null, 2)], { type: 'application/json' });
      name = `mifos_${this.entityType}_payloads.json`;
    } else {
      const payloads = this.transformResult.payloads;
      const keys = Object.keys(payloads[0] || {});
      const csv = [
        keys.join(','), 
        ...payloads.map((p: any) => keys.map(k => JSON.stringify(p[k] ?? '')).join(','))
      ].join('\n');
      blob = new Blob([csv], { type: 'text/csv' });
      name = `mifos_${this.entityType}_payloads.csv`;
    }

    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  getMappingKeys(): string[] {
    if (!this.mapping) return [];
    return Object.keys(this.mapping);
  }

  buildCharts(): void {
    if (!this.uploadResult) return;

    // Destroy existing charts
    if (this.chartInstances['completeness']) {
      this.chartInstances['completeness'].destroy();
    }
    if (this.chartInstances['dtypes']) {
      this.chartInstances['dtypes'].destroy();
    }

    // 1. Column Completeness Bar Chart
    const completenessCtx = document.getElementById('completenessChart') as HTMLCanvasElement;
    if (completenessCtx && this.uploadResult.completeness) {
      const labels = Object.keys(this.uploadResult.completeness);
      const data = Object.values(this.uploadResult.completeness);

      this.chartInstances['completeness'] = new Chart(completenessCtx, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Completeness %',
            data: data,
            backgroundColor: '#3b82f6',
            borderRadius: 4
          }]
        },
        options: {
          indexAxis: 'y', // horizontal bar chart
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: {
              min: 0,
              max: 100
            }
          }
        }
      });
    }

    // 2. Data Type Distribution Pie Chart
    const dtypesCtx = document.getElementById('dtypesChart') as HTMLCanvasElement;
    if (dtypesCtx && this.uploadResult.dtype_distribution) {
      const labels = Object.keys(this.uploadResult.dtype_distribution);
      const data = Object.values(this.uploadResult.dtype_distribution);
      const colors = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b'];

      this.chartInstances['dtypes'] = new Chart(dtypesCtx, {
        type: 'pie',
        data: {
          labels: labels,
          datasets: [{
            data: data,
            backgroundColor: colors.slice(0, labels.length)
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right' }
          }
        }
      });
    }
  }
}
