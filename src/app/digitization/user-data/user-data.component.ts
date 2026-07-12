import { Component, OnInit, ChangeDetectorRef, AfterViewInit } from '@angular/core';
import { AiApiService } from '../services/ai-api.service';
import Chart from 'chart.js/auto';

@Component({
  selector: 'mifosx-user-data',
  standalone: false,
  templateUrl: './user-data.component.html',
  styleUrls: ['./user-data.component.scss']
})
export class UserDataComponent implements OnInit {
  users: any[] = [];
  loading: boolean = true;
  showForm: boolean = false;
  
  radarChart: Chart | null = null;
  barCharts: { [docHash: string]: Chart } = {};
  
  form: any = {
    full_name: '', email: '', phone: '', account_number: '',
    bank_name: '', account_type: 'Savings', currency: 'USD',
    current_balance: 0, avg_monthly_income: 0, avg_monthly_expense: 0,
    credit_score: 0, risk_level: 'Unknown', notes: ''
  };

  selectedUser: any = null;
  profile: any = null;
  profileLoading: boolean = false;
  
  cachedDocs: any[] = [];
  linkingDoc: boolean = false;
  
  userSearch: string = '';
  currentPage: number = 1;
  perPage: number = 10;

  constructor(private aiApi: AiApiService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.aiApi.getUsers().subscribe({
      next: (data: any) => {
        this.users = Array.isArray(data) ? data : data.users || [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  handleSubmit(): void {
    this.aiApi.createUser(this.form).subscribe({
      next: () => {
        this.showForm = false;
        this.form = {
          full_name: '', email: '', phone: '', account_number: '',
          bank_name: '', account_type: 'Savings', currency: 'USD',
          current_balance: 0, avg_monthly_income: 0, avg_monthly_expense: 0,
          credit_score: 0, risk_level: 'Unknown', notes: ''
        };
        this.loadUsers();
        this.cdr.detectChanges();
      },
      error: (err) => {
        alert(err.message);
        this.cdr.detectChanges();
      }
    });
  }

  handleDelete(id: number): void {
    if (!confirm('Delete this user and all linked documents?')) return;
    this.aiApi.deleteUser(id).subscribe({
      next: () => {
        if (this.selectedUser?.id === id) {
          this.selectedUser = null;
          this.profile = null;
        }
        this.loadUsers();
        this.cdr.detectChanges();
      },
      error: (err) => {
        alert(err.message);
        this.cdr.detectChanges();
      }
    });
  }

  openProfile(user: any): void {
    this.selectedUser = user;
    this.profileLoading = true;
    this.profile = null;
    
    this.aiApi.getUserFullProfile(user.id).subscribe({
      next: (data) => {
        this.profile = data;
        
        this.aiApi.getCachedDocs().subscribe({
          next: (cached) => {
            this.cachedDocs = cached.documents || cached || [];
            this.cdr.detectChanges();
          },
          error: () => {}
        });
        
        this.profileLoading = false;
        this.cdr.detectChanges();
        this.buildCharts();
      },
      error: () => {
        this.profileLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  linkDocument(docHash: string): void {
    if (!this.selectedUser) return;
    this.linkingDoc = true;
    
    this.aiApi.saveUserDocument(this.selectedUser.id, docHash).subscribe({
      next: () => {
        this.aiApi.getUserFullProfile(this.selectedUser.id).subscribe({
          next: (data) => {
            this.profile = data;
            this.linkingDoc = false;
            this.cdr.detectChanges();
            this.buildCharts();
          },
          error: () => {
            this.linkingDoc = false;
            this.cdr.detectChanges();
          }
        });
      },
      error: (err) => {
        alert(err.message);
        this.linkingDoc = false;
        this.cdr.detectChanges();
      }
    });
  }

  buildCharts(): void {
    setTimeout(() => {
      // Clean up existing charts
      if (this.radarChart) {
        this.radarChart.destroy();
      }
      Object.values(this.barCharts).forEach(c => c.destroy());
      this.barCharts = {};

      if (!this.profile) return;
      const u = this.profile.user;

      // 1. Radar Chart
      const radarCanvas = document.getElementById('riskRadarChart') as HTMLCanvasElement;
      if (radarCanvas) {
        const creditVal = Math.min(100, (u.credit_score || 0) / 9);
        const incomeVal = Math.min(100, (u.avg_monthly_income || 0) / 500);
        const balanceVal = Math.min(100, (u.current_balance || 0) / 1000);
        const depositsVal = Math.min(100, (u.total_deposits || 0) / 1000);
        const stabilityVal = u.risk_level === 'Low' ? 85 : u.risk_level === 'Medium' ? 55 : 25;

        this.radarChart = new Chart(radarCanvas, {
          type: 'radar',
          data: {
            labels: ['Credit Score', 'Income', 'Balance', 'Deposits', 'Stability'],
            datasets: [{
              label: 'Risk Profile',
              data: [creditVal, incomeVal, balanceVal, depositsVal, stabilityVal],
              backgroundColor: 'rgba(59, 130, 246, 0.2)',
              borderColor: '#3b82f6',
              pointBackgroundColor: '#3b82f6',
              pointBorderColor: '#fff',
              pointHoverBackgroundColor: '#fff',
              pointHoverBorderColor: '#3b82f6'
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              r: {
                min: 0,
                max: 100,
                angleLines: { color: 'rgba(255,255,255,0.1)' },
                grid: { color: 'rgba(255,255,255,0.1)' },
                pointLabels: { color: '#94a3b8', font: { size: 10 } },
                ticks: { display: false }
              }
            },
            plugins: { legend: { display: false } }
          }
        });
      }

      // 2. Document Bar Charts
      this.profile.documents?.forEach((doc: any) => {
        if (!doc.bank_metrics) return;
        const canvas = document.getElementById('barChart-' + doc.hash) as HTMLCanvasElement;
        if (canvas) {
          const m = doc.bank_metrics;
          this.barCharts[doc.hash] = new Chart(canvas, {
            type: 'bar',
            data: {
              labels: ['Credits', 'Debits', 'Net'],
              datasets: [{
                data: [m.total_credits || 0, m.total_debits || 0, m.net_flow || 0],
                backgroundColor: ['#10b981', '#ef4444', '#3b82f6'],
                borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 }
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
                y: { ticks: { color: '#94a3b8', font: { size: 9 } }, border: { dash: [4, 4] }, grid: { color: 'rgba(255,255,255,0.05)' } }
              }
            }
          });
        }
      });
    }, 100);
  }

  getCurrencySymbol(cur: string): string {
    const map: any = { INR: '₹', USD: '$', GBP: '£', EUR: '€', KES: 'KSh', ZAR: 'R', SGD: 'S$', AUD: 'A$', CAD: 'C$', PHP: '₱' };
    return map[cur] || cur || '$';
  }
  
  getRiskColor(level: string): string {
    if (level === 'Low') return '#10b981';
    if (level === 'Medium') return '#f59e0b';
    if (level === 'High') return '#ef4444';
    return '#64748b';
  }

  getFilteredUsers(): any[] {
    let list = this.users;
    if (this.userSearch) {
      const q = this.userSearch.toLowerCase();
      list = list.filter(u => 
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.bank_name || '').toLowerCase().includes(q) ||
        (u.account_number || '').toLowerCase().includes(q)
      );
    }
    
    const start = (this.currentPage - 1) * this.perPage;
    return list.slice(start, start + this.perPage);
  }

  getTotalPages(): number {
    let list = this.users;
    if (this.userSearch) {
      const q = this.userSearch.toLowerCase();
      list = list.filter(u => 
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    }
    return Math.ceil(list.length / this.perPage);
  }

  setPage(p: number): void {
    if (p >= 1 && p <= this.getTotalPages()) {
      this.currentPage = p;
    }
  }

  getPageArray(): number[] {
    return Array(this.getTotalPages()).fill(0).map((x, i) => i + 1);
  }

  getAvgBalance(): string {
    if (!this.users || this.users.length === 0) return '0';
    const sum = this.users.reduce((acc, u) => acc + (u.current_balance || 0), 0);
    const avg = sum / this.users.length;
    return avg.toLocaleString(undefined, { maximumFractionDigits: 0 });
  }

  getHighRiskCount(): number {
    return this.users.filter(u => u.risk_level === 'High').length;
  }

  getLowRiskCount(): number {
    return this.users.filter(u => u.risk_level === 'Low').length;
  }
}
