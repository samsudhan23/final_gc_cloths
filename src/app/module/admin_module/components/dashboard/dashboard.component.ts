import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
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
    TagModule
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

  private readonly load$ = new Subject<void>();
  private charts: ECharts[] = [];

  constructor(
    private dashboardService: AdminDashboardService,
    private router: Router,
    private destroyRef: DestroyRef
  ) {}

  ngOnInit(): void {
    this.load$
      .pipe(
        switchMap(() => {
          this.loading = true;
          this.error = '';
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
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((response) => {
        if (!response?.result) {
          return;
        }
        this.data = response.result;
        setTimeout(() => this.paintCharts());
      });
    this.load$.next();
  }

  refresh(): void {
    if (this.loading) {
      return;
    }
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
    if (status === 'Cancelled' || status === 'Failed') {
      return 'danger';
    }
    return 'secondary';
  }

  get cards(): any[] {
    const summary = this.data?.summary;
    if (!summary) {
      return [];
    }
    return [
      { title: 'Total Revenue', value: this.money(summary.revenue.value), growth: summary.revenue.growth, hint: 'Paid orders only', icon: 'pi pi-wallet', route: '/admin/orders' },
      { title: 'Total Orders', value: summary.orders.value, growth: summary.orders.growth, hint: 'All orders in range', icon: 'pi pi-shopping-bag', route: '/admin/orders' },
      { title: 'Total Customers', value: summary.customers.value, growth: summary.customers.growth, hint: `${summary.customers.newInPeriod} new in this period`, icon: 'pi pi-users', route: '/admin/users' },
      { title: 'Total Products', value: summary.products.value, growth: summary.products.growth, hint: `${summary.products.newInPeriod} added in this period`, icon: 'pi pi-box', route: '/admin/products' },
      { title: 'Placed Orders', value: summary.placedOrders.value, growth: summary.placedOrders.growth, hint: 'Status: Placed', icon: 'pi pi-clock', route: '/admin/orders' },
      { title: 'Low Stock', value: summary.lowStock.value, growth: summary.lowStock.growth, hint: `At or below ${summary.lowStock.threshold} units`, icon: 'pi pi-exclamation-triangle', route: '/admin/products' },
      { title: 'Delivered', value: summary.delivered.value, growth: summary.delivered.growth, hint: 'Delivered in this period', icon: 'pi pi-check-circle', route: '/admin/orders' },
      { title: 'Cancelled', value: summary.cancelled.value, growth: summary.cancelled.growth, hint: 'Cancelled in this period', icon: 'pi pi-times-circle', route: '/admin/orders' }
    ];
  }

  get totalPages(): number {
    const total = this.data?.orders?.pagination?.total || 0;
    return Math.max(1, Math.ceil(total / this.pageSize));
  }

  ngOnDestroy(): void {
    this.disposeCharts();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.charts.forEach((chart) => chart.resize());
  }

  hasPositive(rows: any[] | undefined, key: string): boolean {
    return (rows || []).some((row) => Number(row?.[key]) > 0);
  }

  private paintCharts(): void {
    this.disposeCharts();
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
    requestAnimationFrame(() => this.charts.forEach((chart) => chart.resize()));
  }

  private mount(host: ElementRef<HTMLDivElement> | undefined, option: EChartsCoreOption | null): void {
    if (!host?.nativeElement || !option) {
      return;
    }
    const chart = init(host.nativeElement);
    chart.setOption(option, true);
    this.charts.push(chart);
  }

  private disposeCharts(): void {
    this.charts.forEach((chart) => chart.dispose());
    this.charts = [];
  }

  private reducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
