import { Component, ViewChild, ChangeDetectorRef } from '@angular/core';
import { MatStepper } from '@angular/material/stepper';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AiApiService } from '../services/ai-api.service';

interface ColumnMapping {
  source: string;
  target_table: string;
  target_column: string;
  confidence: number;
}

@Component({
  standalone: false,
  selector: 'mifosx-migration-approval',
  templateUrl: './migration-approval.component.html',
  styleUrls: ['./migration-approval.component.scss']
})
export class MigrationApprovalComponent {
  @ViewChild('stepper') stepper!: MatStepper;

  loading = false;
  entityType = 'client';
  entityTypes = ['client', 'loan', 'savings'];

  // Step 1: Upload
  file: File | null = null;
  uploadResult: any = null;

  // Step 2: Mapping
  mappingData: ColumnMapping[] = [];
  mappingDataSource = new MatTableDataSource<ColumnMapping>();
  mappingColumns = ['source', 'target_table', 'target_column', 'confidence'];
  schemaHint: any = {};

  // Step 3 & 4: Transform + Validation
  transformResult: any = null;
  previewDataSource = new MatTableDataSource<any>();
  previewColumns: string[] = [];
  errorDataSource = new MatTableDataSource<any>();
  errorColumns = ['row', 'field', 'message'];

  // Step 5: Execution
  executionResult: any = null;

  constructor(
    private aiApi: AiApiService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) {}

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      this.file = input.files[0];
    }
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer?.files.length) {
      this.file = event.dataTransfer.files[0];
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  uploadFile(): void {
    if (!this.file) return;
    this.loading = true;
    const formData = new FormData();
    formData.append('file', this.file);

    this.aiApi.uploadMigration(formData).subscribe({
      next: (res) => {
        this.uploadResult = res;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.snackBar.open(err.error?.error || 'Upload failed', 'Dismiss', { duration: 5000 });
        this.loading = false;
      }
    });
  }

  generateMappings(): void {
    if (!this.uploadResult?.columns) return;
    this.loading = true;

    this.aiApi.mapColumns(this.uploadResult.columns).subscribe({
      next: (res) => {
        this.mappingData = res.mapping;
        this.mappingDataSource.data = this.mappingData;
        this.schemaHint = res.schema_hint || {};
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.snackBar.open('Mapping failed', 'Dismiss', { duration: 5000 });
        this.loading = false;
      }
    });
  }

  getTargetTables(): string[] {
    return Object.keys(this.schemaHint);
  }

  getTargetColumns(table: string): string[] {
    return this.schemaHint[table] || [];
  }

  updateMapping(index: number, field: 'target_table' | 'target_column', value: string): void {
    this.mappingData[index][field] = value;
    if (field === 'target_table') {
      this.mappingData[index].target_column = '';
    }
    this.mappingData[index].confidence = 1.0;
    this.mappingDataSource.data = [...this.mappingData];
  }

  previewTransform(): void {
    if (!this.uploadResult?.hash) return;
    this.loading = true;

    this.aiApi.transformData(this.uploadResult.hash, this.mappingData, this.entityType).subscribe({
      next: (res) => {
        this.transformResult = res;
        if (res.payloads?.length) {
          this.previewColumns = Object.keys(res.payloads[0]);
          this.previewDataSource.data = res.payloads.slice(0, 10);
        }
        this.errorDataSource.data = res.errors || [];
        this.loading = false;
        this.cdr.detectChanges();
        setTimeout(() => this.stepper.next());
      },
      error: () => {
        this.snackBar.open('Transform failed', 'Dismiss', { duration: 5000 });
        this.loading = false;
      }
    });
  }

  approve(): void {
    if (!this.uploadResult?.hash) return;
    this.loading = true;

    this.aiApi.executeMigration(this.uploadResult.hash, this.entityType, this.mappingData).subscribe({
      next: (res) => {
        this.executionResult = res;
        this.loading = false;
        this.snackBar.open('Migration executed successfully!', 'Done', { duration: 5000 });
      },
      error: (err) => {
        this.snackBar.open(err.error?.error || 'Execution failed', 'Dismiss', { duration: 5000 });
        this.loading = false;
      }
    });
  }

  getConfidenceColor(confidence: number): string {
    if (confidence >= 0.8) return '#16a34a';
    if (confidence >= 0.5) return '#f59e0b';
    return '#dc2626';
  }

  reset(): void {
    this.file = null;
    this.uploadResult = null;
    this.mappingData = [];
    this.mappingDataSource.data = [];
    this.transformResult = null;
    this.previewDataSource.data = [];
    this.errorDataSource.data = [];
    this.executionResult = null;
    this.stepper.reset();
  }
}
