import { Component, OnInit, ViewChild, ElementRef, AfterViewChecked, Input, ChangeDetectorRef } from '@angular/core';
import { AiApiService } from '../services/ai-api.service';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'mifosx-ai-chatbot',
  standalone: false,
  templateUrl: './ai-chatbot.component.html',
  styleUrls: ['./ai-chatbot.component.scss']
})
export class AiChatbotComponent implements OnInit, AfterViewChecked {
  @Input() isWidgetMode: boolean = false;
  
  @ViewChild('chatContainer') private chatContainer!: ElementRef;
  
  messages: any[] = [];
  input: string = '';
  loading: boolean = false;

  // Session State
  sessionId: string = '';
  chatSessions: any[] = [];
  loadingSessions: boolean = false;
  showHistorySidebar: boolean = true;

  constructor(private aiApi: AiApiService, private cdr: ChangeDetectorRef) {
    // Configure marked for tables/GFM
    marked.setOptions({
      gfm: true,
      breaks: true
    });
  }

  ngOnInit(): void {
    this.generateSessionId();
    this.loadChatSessions(true);
    this.cdr.detectChanges();
  }

  generateSessionId(): void {
    this.sessionId = 'sess_' + Math.random().toString(36).substring(2, 15);
  }

  loadChatSessions(autoSelect: boolean = false): void {
    this.loadingSessions = true;
    this.cdr.detectChanges();
    this.aiApi.getChatSessions('').subscribe({
      next: (res: any) => {
        this.chatSessions = res.sessions || [];
        this.loadingSessions = false;
        if (autoSelect && this.chatSessions.length > 0 && this.messages.length === 0) {
          this.switchSession(this.chatSessions[0]);
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error(err);
        this.loadingSessions = false;
        this.cdr.detectChanges();
      }
    });
  }

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  scrollToBottom(): void {
    try {
      this.chatContainer.nativeElement.scrollTop = this.chatContainer.nativeElement.scrollHeight;
    } catch(err) { }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  async sendMessage(): Promise<void> {
    if (!this.input.trim() || this.loading) return;

    const userMsg = this.input.trim();
    this.messages.push({ role: 'user', content: userMsg, timestamp: new Date() });
    this.input = '';
    this.loading = true;
    this.cdr.detectChanges();

    setTimeout(() => this.scrollToBottom(), 50);

    this.aiApi.sendMessage(userMsg, this.sessionId, '').subscribe({
      next: (res: any) => {
        this.messages.push({
          role: 'ai',
          content: res.reply || '',
          timestamp: new Date(),
          structured: res.structured || null,
          intent: res.intent || null,
          documentRef: res.document_ref || null
        });
        this.loading = false;
        this.cdr.detectChanges();
        this.scrollToBottom();

        if (res.structured) {
          setTimeout(() => this.buildCharts(res.structured, this.messages.length - 1), 100);
        }

        if (this.messages.length === 2) {
          this.loadChatSessions();
        }
      },
      error: (err) => {
        this.messages.push({
          role: 'ai',
          content: 'Sorry, I encountered an error. Please try again later.',
          isError: true,
          timestamp: new Date()
        });
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  formatMessage(text: string): string {
    if (!text) return '';
    try {
      const parsed = marked.parse(text);
      return DOMPurify.sanitize(parsed as string);
    } catch (e) {
      return text; // Fallback
    }
  }

  // Session Actions
  startNewChat(): void {
    this.messages = [];
    this.generateSessionId();
    if (this.isWidgetMode) this.showHistorySidebar = false;
    this.cdr.detectChanges();
  }

  switchSession(sess: any): void {
    this.sessionId = sess.session_id;
    this.messages = [];
    this.loading = true;

    if (this.isWidgetMode) this.showHistorySidebar = false;

    this.cdr.detectChanges();

    this.aiApi.getChatHistory(this.sessionId).subscribe({
      next: (res: any) => {
        const history = res.messages || res.history || [];
        if (history.length > 0) {
          this.messages = history.map((msg: any) => ({
            role: msg.role === 'user' ? 'user' : 'ai',
            content: msg.content,
            timestamp: new Date(msg.created_at || msg.timestamp),
            structured: msg.structured || null,
            documentRef: msg.document_ref || null,
          }));
          
          // Rebuild charts for any messages that have structured data
          setTimeout(() => {
            this.messages.forEach((msg, idx) => {
              if (msg.structured) this.buildCharts(msg.structured, idx);
            });
          }, 200);
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load history', err);
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  deleteSession(sess: any, event: Event): void {
    event.stopPropagation();
    this.aiApi.deleteChatSession(sess.session_id).subscribe({
      next: () => {
        this.chatSessions = this.chatSessions.filter(s => s.session_id !== sess.session_id);
        if (this.sessionId === sess.session_id) {
          this.startNewChat();
        }
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to delete', err)
    });
  }

  // Helper method for Chart.js
  chartInstances: { [key: string]: any } = {};

  buildCharts(structured: any, messageIndex: number) {
    if (!structured) return;

    // 1. Pie Chart (Expense Breakdown)
    if (structured.pie_chart) {
      const canvasId = `pieChart_${messageIndex}`;
      const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
      if (canvas) {
        if (this.chartInstances[canvasId]) this.chartInstances[canvasId].destroy();
        
        const labels = structured.pie_chart.map((d: any) => d.category);
        const data = structured.pie_chart.map((d: any) => d.amount);
        const colors = ['#2F80ED', '#27AE60', '#EB5757', '#F2C94C', '#6C63FF', '#56CCF2', '#F2994A', '#BB6BD9'];

        this.chartInstances[canvasId] = new Chart(canvas, {
          type: 'pie',
          data: {
            labels,
            datasets: [{ data, backgroundColor: colors, borderWidth: 0 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { font: { size: 10 }, padding: 10 } },
              tooltip: {
                callbacks: {
                  label: (context: any) => {
                    return ` ${context.label}: ${structured.currency_symbol || '₹'}${context.raw.toLocaleString()}`;
                  }
                }
              }
            }
          }
        });
      }
    }

    // 2. Trend Chart (Bar or Line)
    if (structured.trend_chart && structured.trend_chart.length > 0) {
      const canvasId = `trendChart_${messageIndex}`;
      const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
      if (canvas) {
        if (this.chartInstances[canvasId]) this.chartInstances[canvasId].destroy();

        const xKey = structured.trend_chart[0].month ? 'month' : 'date';
        const labels = structured.trend_chart.map((d: any) => d[xKey]);
        const keys = Object.keys(structured.trend_chart[0]).filter(k => k !== 'month' && k !== 'date');
        
        const isArea = keys.includes('balance');
        const datasets = keys.map(k => {
          if (k === 'balance') {
            return {
              label: 'Balance',
              data: structured.trend_chart.map((d: any) => d[k]),
              borderColor: '#2F80ED',
              backgroundColor: 'rgba(47, 128, 237, 0.2)',
              fill: true,
              tension: 0.4
            };
          }
          const colors: any = { credits: '#27AE60', debits: '#EB5757', net: '#6C63FF' };
          return {
            label: k.charAt(0).toUpperCase() + k.slice(1),
            data: structured.trend_chart.map((d: any) => d[k]),
            backgroundColor: colors[k] || '#2F80ED',
            borderRadius: 4
          };
        });

        this.chartInstances[canvasId] = new Chart(canvas, {
          type: isArea ? 'line' : 'bar',
          data: { labels, datasets },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { grid: { display: false } },
              y: { 
                grid: { color: '#f0f0f0' },
                ticks: {
                  callback: (value: any) => {
                    return `${structured.currency_symbol || '₹'}${(Number(value) / 1000).toFixed(0)}k`;
                  }
                }
              }
            },
            plugins: { legend: { position: 'top', labels: { font: { size: 10 } } } }
          }
        });
      }
    }
  }

  // Get Object Keys for table parsing
  getObjectKeys(obj: any): string[] {
    if (!obj || obj.length === 0) return [];
    return Object.keys(obj[0]).filter(k => k !== 'month' && k !== 'date');
  }

  getTrendTitle(type: string): string {
    switch (type) {
      case 'balance_analysis': return 'Balance Timeline';
      case 'expense_breakdown': return 'Monthly Spending Trend';
      case 'income_analysis': return 'Income vs Expenses';
      default: return 'Financial Trend';
    }
  }

  clearAllHistory(): void {
    this.aiApi.deleteAllChatSessions('').subscribe({
      next: () => {
        this.chatSessions = [];
        this.startNewChat();
      },
      error: (err) => console.error(err)
    });
  }
}
