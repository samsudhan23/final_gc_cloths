import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { MembershipService } from '../../service/membership.service';

@Component({
  selector: 'app-member-price',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './member-price.component.html',
  styleUrl: './member-price.component.scss'
})
export class MemberPriceComponent implements OnInit, OnDestroy {
  @Input() product: any;
  @Input() compact = true;
  private sub?: Subscription;

  constructor(public membership: MembershipService) {}

  ngOnInit(): void {
    this.sub = this.membership.membership$.subscribe();
    if (!this.membership.current() && this.membership.currentUserId()) {
      this.membership.refresh().subscribe();
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get selling(): number {
    return this.membership.sellingPrice(this.product);
  }

  get payable(): number {
    return this.membership.memberPrice(this.product);
  }

  get showMemberPrice(): boolean {
    return Boolean(this.membership.current()?.eligible) && this.payable < this.selling;
  }
}
