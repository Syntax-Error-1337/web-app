import { Component } from '@angular/core';

@Component({
  selector: 'mifosx-digitization-dashboard',
  standalone: false,
  templateUrl: './digitization-dashboard.component.html',
  styleUrls: ['./digitization-dashboard.component.scss']
})
export class DigitizationDashboardComponent {
  services = [
    {
      title: 'Paper Digitization',
      icon: 'file-alt',
      matIcon: 'document_scanner',
      route: 'paper-digitization',
      color: '#3b82f6',
      description: 'AI-powered OCR to digitize physical paper documents, bank statements, and forms.'
    },
    {
      title: 'AI Support Chatbot',
      icon: 'comment-alt',
      matIcon: 'smart_toy',
      route: 'ai-chatbot',
      color: '#38bdf8',
      description: 'Intelligent, context-aware assistance for internal staff queries and client insights.'
    },
    {
      title: 'Report Templates',
      icon: 'chart-bar',
      matIcon: 'insert_chart',
      route: 'report-templates',
      color: '#10b981',
      description: 'Generate insights and custom analytical reports automatically from core data.'
    },
    {
      title: 'System Migration',
      icon: 'exchange',
      matIcon: 'transform',
      route: 'system-migration',
      color: '#8b5cf6',
      description: 'Migrate data between external systems effortlessly using AI mapping.'
    },
    {
      title: 'Risk Indicator',
      icon: 'shield-alt',
      matIcon: 'gavel',
      route: 'risk-indicator',
      color: '#ef4444',
      description: 'Proactive AI models to assess client and portfolio risks in real-time.'
    },
    {
      title: 'User Data Extraction',
      icon: 'users',
      matIcon: 'supervised_user_circle',
      route: 'user-data',
      color: '#f59e0b',
      description: 'Deep analyze KYC data and extract key user metrics and relationships.'
    }
  ];
}
