import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { init, type ECharts, type EChartsCoreOption } from 'echarts/core';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { catchError, finalize, of, Subject, switchMap } from 'rxjs';
import { AdminDashboardService } from '../../service/dashboard/admin-dashboard.service';
import { ExcelExportButtonComponent } from '../../shared/excel-export/excel-export-button.component';
import { ExcelColumn } from '../../shared/excel-export/excel-export.types';
import { buildDashboardCharts } from './dashboard-echarts';

@Component({
  selector: 'app-dashboard',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DatePickerModule,
    SelectModule,
    SkeletonModule,
    TableModule,
    TagModule,
    ExcelExportButtonComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit, OnDestroy {
  rangeOptions = [
    { label: 'Today', value: 'today' },
    { label: 'Yesterday', value: 'yesterday' },
    { label: 'Last 7 Days', value: 'last7' },
    { label: 'Last 30 Days', value: 'last30' },
    { label: 'Last 3 Months', value: 'last3months' },
    { label: 'Last 6 Months', value: 'last6months' },
    { label: 'This Year', value: 'thisYear' },
    { label: 'Custom Range', value: 'custom' }
  ];
  recentOrderColumns: ExcelColumn[] = [
    { header: 'Order', value: (order) => String(order?.orderId ?? '').slice(-6) },
    { header: 'Customer', field: 'customerName' },
    { header: 'Date', field: 'orderDate', type: 'date' },
    { header: 'Amount', field: 'totalAmount', type: 'number' },
    { header: 'Method', field: 'paymentMethod' },
    { header: 'Payment', field: 'paymentStatus' },
    { header: 'Status', field: 'orderStatus' }
  ];
  topCustomerColumns: ExcelColumn[] = [
    { header: 'Customer', field: 'name' },
    { header: 'Email', field: 'email' },
    { header: 'Orders', field: 'orders', type: 'number' },
    { header: 'Purchase amount', field: 'spend', type: 'number' },
    { header: 'Last order', field: 'lastOrder', type: 'date' }
  ];
  recentMembershipColumns: ExcelColumn[] = [
    { header: 'Membership', field: 'membershipId' },
    { header: 'Customer', field: 'name' },
    { header: 'Email', field: 'email' },
    { header: 'Plan', field: 'planName' },
    { header: 'Status', field: 'status' },
    { header: 'Registered', field: 'createdAt', type: 'date' },
    { header: 'Expiry', field: 'expiryDate', type: 'date' }
  ];
  upcomingExpiryColumns: ExcelColumn[] = [
    { header: 'Membership', field: 'membershipId' },
    { header: 'Customer', field: 'name' },
    { header: 'Plan', field: 'planName' },
    { header: 'Status', field: 'status' },
    { header: 'Expiry', field: 'expiryDate', type: 'date' }
  ];
  range = 'last30';
  fromDate: Date | null = null;
  toDate: Date | null = null;
  page = 1;
  readonly pageSize = 8;

  loading = false;
  error = '';
  data: any = null;

  @ViewChild('revenueHost') revenueHost?: ElementRef<HTMLDivElement>;
  @ViewChild('salesHost') salesHost?: ElementRef<HTMLDivElement>;
  @ViewChild('statusHost') statusHost?: ElementRef<HTMLDivElement>;
  @ViewChild('paymentHost') paymentHost?: ElementRef<HTMLDivElement>;
  @ViewChild('customerHost') customerHost?: ElementRef<HTMLDivElement>;
  @ViewChild('productHost') productHost?: ElementRef<HTMLDivElement>;
  @ViewChild('categoryHost') categoryHost?: ElementRef<HTMLDivElement>;
  @ViewChild('stockHost') stockHost?: ElementRef<HTMLDivElement>;
  @ViewChild('inventoryHost') inventoryHost?: ElementRef<HTMLDivElement>;
  @ViewChild('paidHost') paidHost?: ElementRef<HTMLDivElement>;
  @ViewChild('membershipStatusHost') membershipStatusHost?: ElementRef<HTMLDivElement>;
  @ViewChild('membershipRegHost') membershipRegHost?: ElementRef<HTMLDivElement>;
  @ViewChild('membershipRevenueHost') membershipRevenueHost?: ElementRef<HTMLDivElement>;
  @ViewChild('membershipExpiryHost') membershipExpiryHost?: ElementRef<HTMLDivElement>;

  private readonly load$ = new Subject<void>();
  private charts: ECharts[] = [];
  private paintTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private dashboardService: AdminDashboardService,
    private router: Router,
    private destroyRef: DestroyRef,
    private cdr: ChangeDetectorRef,
    private zone: NgZone
  ) {}

  ngOnInit(): void {
    // Clear any stuck mobile menu mask that blocks clicks across the admin shell.
    this.clearStuckLayoutMask();

    this.load$
      .pipe(
        switchMap(() => {
          this.loading = true;
          this.error = '';
          this.cdr.markForCheck();
          return this.dashboardService.getDashboard({
            range: this.range,
            from: this.range === 'custom' ? this.toParam(this.fromDate) : undefined,
            to: this.range === 'custom' ? this.toParam(this.toDate) : undefined,
            page: this.page,
            limit: this.pageSize
          }).pipe(
            catchError((error) => {
              this.error = error?.error?.message || 'Unable to load the dashboard. Please try again.';
              return of(null);
            }),
            finalize(() => {
              this.loading = false;
              this.cdr.markForCheck();
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((response) => {
        this.zone.run(() => {
          if (!response?.result) {
            this.cdr.detectChanges();
            return;
          }
          // Bind metrics immediately so the page is usable even if charts fail.
          this.data = response.result;
          this.loading = false;
          this.cdr.detectChanges();
          this.schedulePaintCharts();
        });
      });
    this.load$.next();
  }

  refresh(): void {
    // Always allow refresh — switchMap cancels any in-flight request.
    this.load$.next();
  }

  onRangeChange(): void {
    if (this.range === 'custom' && (!this.fromDate || !this.toDate || this.fromDate > this.toDate)) {
      return;
    }
    this.page = 1;
    this.load$.next();
  }

  changePage(nextPage: number): void {
    const total = this.data?.orders?.pagination?.total || 0;
    const pages = Math.max(1, Math.ceil(total / this.pageSize));
    if (nextPage < 1 || nextPage > pages || nextPage === this.page || this.loading) {
      return;
    }
    this.page = nextPage;
    this.load$.next();
  }

  open(route: string): void {
    this.router.navigate([route]);
  }

  money(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return 'Not tracked';
    }
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(value || 0);
  }

  growthLabel(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return 'No prior period';
    }
    const prefix = value > 0 ? '+' : '';
    return `${prefix}${value}% vs previous period`;
  }

  statusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    if (status === 'Delivered' || status === 'Paid') {
      return 'success';
    }
    if (status === 'Shipped' || status === 'Processing' || status === 'Online') {
      return 'info';
    }
    if (status === 'Placed' || status === 'Pending' || status === 'COD') {
      return 'warn';
    }
    if (status === 'Cancelled' || status === 'Failed' || status === 'expired' || status === 'cancelled') {
      return 'danger';
    }
    if (status === 'active' || status === 'trial') {
      return status === 'active' ? 'success' : 'info';
    }
    if (status === 'pending_payment') {
      return 'warn';
    }
    return 'secondary';
  }

  membershipStatusLabel(status: string): string {
    if (status === 'trial') return 'Free trial';
    if (status === 'pending_payment') return 'Pending payment';
    if (!status) return '—';
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  get cards(): any[] {
    const summary = this.data?.summary;
    if (!summary) {
      return [];
    }
    return [
      { title: 'Total Revenue', value: this.money(summary.revenue?.value), growth: summary.revenue?.growth, hint: 'Paid orders only', icon: 'pi pi-wallet', route: '/admin/orders' },
      { title: 'Total Orders', value: summary.orders?.value ?? 0, growth: summary.orders?.growth, hint: 'All orders in range', icon: 'pi pi-shopping-bag', route: '/admin/orders' },
      { title: 'Total Customers', value: summary.customers?.value ?? 0, growth: summary.customers?.growth, hint: `${summary.customers?.newInPeriod ?? 0} new in this period`, icon: 'pi pi-users', route: '/admin/users' },
      { title: 'Total Products', value: summary.products?.value ?? 0, growth: summary.products?.growth, hint: `${summary.products?.newInPeriod ?? 0} added in this period`, icon: 'pi pi-box', route: '/admin/products' },
      { title: 'Placed Orders', value: summary.placedOrders?.value ?? 0, growth: summary.placedOrders?.growth, hint: 'Status: Placed', icon: 'pi pi-clock', route: '/admin/orders' },
      { title: 'Low Stock', value: summary.lowStock?.value ?? 0, growth: summary.lowStock?.growth, hint: `At or below ${summary.lowStock?.threshold ?? 5} units`, icon: 'pi pi-exclamation-triangle', route: '/admin/products' },
      { title: 'Delivered', value: summary.delivered?.value ?? 0, growth: summary.delivered?.growth, hint: 'Delivered in this period', icon: 'pi pi-check-circle', route: '/admin/orders' },
      { title: 'Cancelled', value: summary.cancelled?.value ?? 0, growth: summary.cancelled?.growth, hint: 'Cancelled in this period', icon: 'pi pi-times-circle', route: '/admin/orders' }
    ];
  }

  get membershipCards(): any[] {
    const membership = this.data?.membership;
    if (!membership) {
      return [];
    }
    return [
      { title: 'Total Members', value: membership.totalMembers?.value ?? 0, growth: membership.totalMembers?.growth, hint: `${membership.totalMembers?.newInPeriod ?? 0} new in this period`, icon: 'pi pi-id-card', route: '/admin/membership' },
      { title: 'Active Memberships', value: membership.active?.value ?? 0, growth: membership.active?.growth, hint: `${membership.active?.newInPeriod ?? 0} paid memberships in this period`, icon: 'pi pi-check-circle', route: '/admin/membership' },
      { title: 'Free Trial Members', value: membership.trial?.value ?? 0, growth: membership.trial?.growth, hint: `${membership.trial?.newInPeriod ?? 0} ${(membership.trial?.newInPeriod ?? 0) === 1 ? 'trial' : 'trials'} started in this period`, icon: 'pi pi-star', route: '/admin/membership' },
      { title: 'Expired Memberships', value: membership.expired?.value ?? 0, growth: membership.expired?.growth, hint: `${membership.expired?.newInPeriod ?? 0} expired in this period`, icon: 'pi pi-clock', route: '/admin/membership' },
      { title: 'Membership Revenue', value: this.money(membership.revenue?.value), growth: membership.revenue?.growth, hint: `Lifetime ${this.money(membership.revenue?.lifetime)}`, icon: 'pi pi-wallet', route: '/admin/membership' }
    ];
  }

  get totalPages(): number {
    const total = this.data?.orders?.pagination?.total || 0;
    return Math.max(1, Math.ceil(total / this.pageSize));
  }

  ngOnDestroy(): void {
    if (this.paintTimer) {
      clearTimeout(this.paintTimer);
      this.paintTimer = null;
    }
    this.disposeCharts();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.charts.forEach((chart) => chart.resize());
  }

  hasPositive(rows: any[] | undefined, key: string): boolean {
    return (rows || []).some((row) => Number(row?.[key]) > 0);
  }

  private schedulePaintCharts(): void {
    if (this.paintTimer) {
      clearTimeout(this.paintTimer);
    }
    // Wait for *ngIf hosts to exist, then paint outside Angular to avoid UI jank.
    this.paintTimer = setTimeout(() => {
      this.zone.runOutsideAngular(() => {
        try {
          this.paintCharts();
        } catch (err) {
          console.error('Dashboard charts failed:', err);
        }
      });
    }, 50);
  }

  private paintCharts(): void {
    this.disposeCharts();
    if (!this.data) {
      return;
    }
    const charts = buildDashboardCharts(this.data, this.reducedMotion(), (value) => this.money(value));
    this.mount(this.revenueHost, charts.revenue);
    this.mount(this.salesHost, charts.sales);
    this.mount(this.statusHost, charts.status);
    this.mount(this.paymentHost, charts.payments);
    this.mount(this.customerHost, charts.customers);
    this.mount(this.productHost, charts.products);
    this.mount(this.categoryHost, charts.categories);
    this.mount(this.stockHost, charts.lowStock);
    this.mount(this.inventoryHost, charts.inventory);
    this.mount(this.paidHost, charts.paidRate);
    this.mount(this.membershipStatusHost, charts.membershipStatus);
    this.mount(this.membershipRegHost, charts.membershipRegistrations);
    this.mount(this.membershipRevenueHost, charts.membershipRevenue);
    this.mount(this.membershipExpiryHost, charts.membershipExpiry);
    requestAnimationFrame(() => this.charts.forEach((chart) => {
      try {
        chart.resize();
      } catch {
        /* ignore disposed charts */
      }
    }));
  }

  private mount(host: ElementRef<HTMLDivElement> | undefined, option: EChartsCoreOption | null): void {
    if (!host?.nativeElement || !option) {
      return;
    }
    try {
      const chart = init(host.nativeElement);
      chart.setOption(option, true);
      this.charts.push(chart);
    } catch (err) {
      console.error('Failed to mount dashboard chart:', err);
    }
  }

  private disposeCharts(): void {
    this.charts.forEach((chart) => {
      try {
        chart.dispose();
      } catch {
        /* ignore */
      }
    });
    this.charts = [];
  }

  private reducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private clearStuckLayoutMask(): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.body.classList.remove('blocked-scroll');
  }

  private toParam(value: Date | null): string | undefined {
    if (!value) {
      return undefined;
    }
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${value.getFullYear()}-${month}-${day}`;
  }
}
