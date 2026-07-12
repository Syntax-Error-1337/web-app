import { Component, ChangeDetectorRef } from '@angular/core';

@Component({
  selector: 'mifosx-digitization',
  standalone: false,
  templateUrl: './digitization.component.html',
  styleUrls: ['./digitization.component.scss']
})
export class DigitizationComponent {
  constructor(private cdr: ChangeDetectorRef) {}
  isSidebarOpen: boolean = true;
  isChatWidgetOpen: boolean = false;

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
    this.cdr.detectChanges();
  }

  toggleChatWidget(): void {
    this.isChatWidgetOpen = !this.isChatWidgetOpen;
    this.cdr.detectChanges();
  }
}

