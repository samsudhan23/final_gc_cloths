import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { MembershipService, MembershipState } from '../../../shared/service/membership.service';
import { RazorpayService } from '../../../shared/service/razorpay.service';
import { AppSettingsService } from '../../../shared/service/app-settings.service';

@Component({
  selector: 'app-membership',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './membership.component.html',
  styleUrl: './membership.component.scss'
})
export class MembershipComponent implements OnInit {
  membership: MembershipState | null = null;
  plans: any[] = [];
  loading = true;
  payingPlanId: string | null = null;

  constructor(
    private membershipService: MembershipService,
    private razorpay: RazorpayService,
    private toast: ToastrService,
    private router: Router,
    private appSettings: AppSettingsService
  ) {}

  ngOnInit(): void {
    this.appSettings.loadPublic().subscribe();
    if (!this.membershipService.currentUserId()) {
      this.router.navigate(['/user/user-profile']);
      return;
    }
    this.load();
  }

  load(): void {
    this.loading = true;
    this.membershipService.refresh().subscribe((membership) => {
      this.membership = membership;
      this.membershipService.getPlans().subscribe((plans) => {
        this.plans = plans;
        this.loading = false;
      });
    });
  }

  statusLabel(status?: string): string {
    const labels: Record<string, string> = {
      trial: 'Free Trial',
      active: 'Active Paid Membership',
      expired: 'Expired',
      cancelled: 'Cancelled',
      pending_payment: 'Pending Payment'
    };
    return labels[status || ''] || 'No membership';
  }

  buy(plan: any): void {
    if (this.payingPlanId) return;
    if (this.appSettings.current().enableOnline === false) {
      this.toast.error('Online payments are currently disabled');
      return;
    }
    this.payingPlanId = plan._id;
    this.membershipService.createPayment(plan._id).subscribe({
      next: (res) => {
        const payment = res?.result;
        if (!payment) {
          this.payingPlanId = null;
          this.toast.error(res?.message || 'Unable to start payment');
          return;
        }
        if (payment.gateway === 'razorpay') {
          this.payWithRazorpay(plan, payment);
          return;
        }
        const confirmed = window.confirm(`Confirm membership payment of ₹${plan.price} for ${plan.name}?`);
        if (!confirmed) {
          this.payingPlanId = null;
          this.membershipService.cancelPayment(payment.paymentId, false, 'Payment cancelled').subscribe(() => this.load());
          return;
        }
        this.membershipService.verifyPayment({
          paymentId: payment.paymentId,
          verifyToken: payment.verifyToken
        }).subscribe({
          next: (verify) => {
            this.payingPlanId = null;
            this.toast.success(verify?.message || 'Membership activated');
            this.load();
          },
          error: (error) => {
            this.payingPlanId = null;
            this.membershipService.cancelPayment(payment.paymentId, true, error?.error?.message).subscribe();
            this.toast.error(error?.error?.message || 'Payment verification failed');
            this.load();
          }
        });
      },
      error: (error) => {
        this.payingPlanId = null;
        this.toast.error(error?.error?.message || 'Unable to start payment');
      }
    });
  }

  private payWithRazorpay(plan: any, payment: any): void {
    const user = JSON.parse(localStorage.getItem('role') || '{}');
    this.razorpay.initiatePayment({
      amount: payment.amount,
      orderId: payment.razorpayOrderId,
      customerName: user?.email || 'Customer',
      customerEmail: user?.email || '',
      description: plan.name,
      key: payment.razorpayKeyId
    }).subscribe({
      next: (response) => {
        if (!response?.success) {
          this.payingPlanId = null;
          this.membershipService.cancelPayment(payment.paymentId, false, response?.error).subscribe(() => this.load());
          if (response?.error !== 'Payment cancelled by user') {
            this.toast.error(response?.error || 'Payment failed');
          }
          return;
        }
        this.membershipService.verifyPayment({
          paymentId: payment.paymentId,
          razorpay_order_id: response.orderId,
          razorpay_payment_id: response.paymentId,
          razorpay_signature: response.signature
        }).subscribe({
          next: (verify) => {
            this.payingPlanId = null;
            this.toast.success(verify?.message || 'Membership activated');
            this.load();
          },
          error: (error) => {
            this.payingPlanId = null;
            this.toast.error(error?.error?.message || 'Payment verification failed');
            this.load();
          }
        });
      },
      error: () => {
        this.payingPlanId = null;
        this.membershipService.cancelPayment(payment.paymentId, true, 'Payment initiation failed').subscribe(() => this.load());
        this.toast.error('Payment initiation failed');
      }
    });
  }

  scrollToPlans(): void {
    document.getElementById('membership-plans')?.scrollIntoView({ behavior: 'smooth' });
  }

  cancel(): void {
    this.membershipService.cancelMembership().subscribe({
      next: () => {
        this.toast.success('Membership cancelled');
        this.load();
      },
      error: (error) => this.toast.error(error?.error?.message || 'Unable to cancel membership')
    });
  }
}
