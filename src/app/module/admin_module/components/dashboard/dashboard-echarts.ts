import { graphic, use, type EChartsCoreOption } from 'echarts/core';
import { BarChart, GaugeChart, LineChart, PieChart, TreemapChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

use([
  LineChart,
  BarChart,
  PieChart,
  TreemapChart,
  GaugeChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  CanvasRenderer
]);

const COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#f59e0b', '#f43f5e', '#8b5cf6'];

export interface DashboardCharts {
  revenue: EChartsCoreOption | null;
  sales: EChartsCoreOption | null;
  status: EChartsCoreOption | null;
  payments: EChartsCoreOption | null;
  customers: EChartsCoreOption | null;
  products: EChartsCoreOption | null;
  categories: EChartsCoreOption | null;
  lowStock: EChartsCoreOption | null;
  inventory: EChartsCoreOption;
  paidRate: EChartsCoreOption;
  membershipStatus: EChartsCoreOption | null;
  membershipRegistrations: EChartsCoreOption | null;
  membershipRevenue: EChartsCoreOption | null;
  membershipExpiry: EChartsCoreOption | null;
}

export function buildDashboardCharts(
  data: any,
  reducedMotion: boolean,
  money: (value: number) => string
): DashboardCharts {
  const series = data?.sales?.series || [];
  const statuses = (data?.orders?.statuses || []).filter((item: any) => Number(item.count) > 0);
  const methods = (data?.orders?.paymentMethods || []).filter((item: any) => Number(item.count) > 0);
  const products = data?.products?.topSelling || [];
  const categories = (data?.products?.categories || []).filter((item: any) => Number(item.revenue) > 0);
  const registrations = data?.customers?.registrationTrend || [];
  const lowStock = data?.inventory?.lowStock || [];
  const productCount = Number(data?.summary?.products?.value) || 0;
  const outOfStock = Number(data?.inventory?.outOfStockCount) || 0;
  const inStockRate = productCount ? Math.round(((productCount - outOfStock) / productCount) * 100) : 0;
  const orderCount = Number(data?.summary?.orders?.value) || 0;
  const paidOrders = Number(data?.sales?.current?.paidOrders) || 0;
  const paidRate = orderCount ? Math.round((paidOrders / orderCount) * 100) : 0;
  const membershipStatuses = (data?.membership?.statuses || [])
    .filter((item: any) => Number(item.count) > 0)
    .map((item: any) => ({ name: statusLabel(item.status), value: item.count }));
  const membershipRegistrations = data?.membership?.registrationTrend || [];
  const membershipRevenue = data?.membership?.revenueTrend || [];
  const membershipExpiry = (data?.membership?.expiryOverview || []).filter((item: any) => Number(item.count) > 0);

  return {
    revenue: hasValue(series, 'revenue')
      ? areaChart(series.map((item: any) => item.label), series.map((item: any) => item.revenue), 'Received revenue', '#6366f1', reducedMotion, (value) => money(value))
      : null,
    sales: hasValue(series, 'orders')
      ? lineChart(series.map((item: any) => item.label), series.map((item: any) => item.orders), 'Orders', '#0ea5e9', reducedMotion, (value) => `${value} orders`)
      : null,
    status: statuses.length ? donutChart(statuses.map((item: any) => ({ name: item.status, value: item.count })), reducedMotion, false) : null,
    payments: methods.length
      ? donutChart(methods.map((item: any) => ({ name: item.method, value: item.count })), reducedMotion, true, methods.reduce((sum: number, item: any) => sum + Number(item.count), 0))
      : null,
    customers: hasValue(registrations, 'count')
      ? areaChart(registrations.map((item: any) => item.label), registrations.map((item: any) => item.count), 'New customers', '#14b8a6', reducedMotion, (value) => `${value} customers`)
      : null,
    products: hasValue(products, 'unitsSold')
      ? horizontalBar(products.map((item: any) => item.productName), products.map((item: any) => item.unitsSold), 'Units sold', '#818cf8', '#6366f1', reducedMotion, (value) => `${value} sold`)
      : null,
    categories: categories.length ? treemapChart(categories, reducedMotion, money) : null,
    lowStock: hasValue(lowStock, 'quantity')
      ? horizontalBar(
          lowStock.map((item: any) => `${item.productName} · ${item.size}`),
          lowStock.map((item: any) => item.quantity),
          'Units left',
          '#fcd34d',
          '#f59e0b',
          reducedMotion,
          (value) => `${value} left`
        )
      : null,
    inventory: gaugeChart(inStockRate, 'In stock', '#14b8a6', reducedMotion),
    paidRate: gaugeChart(paidRate, 'Paid orders', '#6366f1', reducedMotion),
    membershipStatus: membershipStatuses.length
      ? donutChart(membershipStatuses, reducedMotion, false)
      : null,
    membershipRegistrations: hasValue(membershipRegistrations, 'count')
      ? areaChart(membershipRegistrations.map((item: any) => item.label), membershipRegistrations.map((item: any) => item.count), 'New memberships', '#8b5cf6', reducedMotion, (value) => `${value} members`)
      : null,
    membershipRevenue: hasValue(membershipRevenue, 'revenue')
      ? areaChart(membershipRevenue.map((item: any) => item.label), membershipRevenue.map((item: any) => item.revenue), 'Membership revenue', '#0ea5e9', reducedMotion, (value) => money(value))
      : null,
    membershipExpiry: membershipExpiry.length
      ? horizontalBar(
          membershipExpiry.map((item: any) => item.label),
          membershipExpiry.map((item: any) => item.count),
          'Memberships',
          '#fcd34d',
          '#f59e0b',
          reducedMotion,
          (value) => `${value} members`
        )
      : null
  };
}

function statusLabel(status: string): string {
  if (status === 'trial') return 'Free trial';
  if (status === 'pending_payment') return 'Pending payment';
  if (!status) return 'Unknown';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function hasValue(rows: any[], key: string): boolean {
  return rows.some((row) => Number(row?.[key]) > 0);
}

function base(reducedMotion: boolean): Pick<EChartsCoreOption, 'animation' | 'animationDuration' | 'animationEasing' | 'animationDurationUpdate'> {
  return {
    animation: !reducedMotion,
    animationDuration: reducedMotion ? 0 : 450,
    animationEasing: 'cubicOut',
    animationDurationUpdate: reducedMotion ? 0 : 300
  };
}

function tooltip(trigger: 'axis' | 'item', format: (value: number) => string) {
  return {
    trigger,
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderWidth: 0,
    padding: [10, 12],
    textStyle: { color: '#f8fafc', fontSize: 12 },
    extraCssText: 'border-radius:12px;box-shadow:0 12px 28px rgba(15,23,42,0.28);',
    valueFormatter: (value: unknown) => format(Number(value) || 0)
  };
}

function areaChart(
  labels: string[],
  values: number[],
  name: string,
  color: string,
  reducedMotion: boolean,
  format: (value: number) => string
): EChartsCoreOption {
  return {
    ...base(reducedMotion),
    color: [color],
    tooltip: { ...tooltip('axis', format), axisPointer: { type: 'line', lineStyle: { color, width: 1 } } },
    grid: { left: 48, right: 16, top: 24, bottom: 28 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: 'rgba(148,163,184,0.35)' } },
      axisLabel: { color: '#64748b', hideOverlap: true }
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(148,163,184,0.16)' } },
      axisLabel: { color: '#64748b' }
    },
    series: [
      {
        name,
        type: 'line',
        smooth: true,
        showSymbol: false,
        symbolSize: 8,
        data: values,
        lineStyle: { width: 3, shadowBlur: 8, shadowColor: 'rgba(99,102,241,0.25)' },
        areaStyle: {
          color: new graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: hexFade(color, 0.45) },
            { offset: 1, color: hexFade(color, 0.02) }
          ])
        },
        emphasis: { focus: 'series' }
      }
    ]
  };
}

function lineChart(
  labels: string[],
  values: number[],
  name: string,
  color: string,
  reducedMotion: boolean,
  format: (value: number) => string
): EChartsCoreOption {
  return {
    ...base(reducedMotion),
    color: [color],
    tooltip: tooltip('axis', format),
    grid: { left: 48, right: 16, top: 24, bottom: 28 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: 'rgba(148,163,184,0.35)' } },
      axisLabel: { color: '#64748b', hideOverlap: true }
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(148,163,184,0.16)' } },
      axisLabel: { color: '#64748b' }
    },
    series: [
      {
        name,
        type: 'line',
        smooth: 0.45,
        showSymbol: true,
        symbol: 'circle',
        symbolSize: 7,
        data: values,
        lineStyle: { width: 3 },
        itemStyle: { color, borderColor: '#ffffff', borderWidth: 2 },
        emphasis: { focus: 'series', scale: 1.4 }
      }
    ]
  };
}

function donutChart(
  data: { name: string; value: number }[],
  reducedMotion: boolean,
  showCenterTotal: boolean,
  total = 0
): EChartsCoreOption {
  return {
    ...base(reducedMotion),
    color: COLORS,
    tooltip: { trigger: 'item', backgroundColor: 'rgba(15, 23, 42, 0.94)', borderWidth: 0, textStyle: { color: '#f8fafc' } },
    legend: { bottom: 0, icon: 'circle', textStyle: { color: '#64748b' } },
    title: showCenterTotal
      ? {
          text: String(total),
          subtext: 'Orders',
          left: 'center',
          top: '36%',
          textStyle: { fontSize: 26, fontWeight: 700, color: '#0f172a' },
          subtextStyle: { color: '#64748b', fontSize: 12 }
        }
      : undefined,
    series: [
      {
        type: 'pie',
        radius: showCenterTotal ? ['58%', '76%'] : ['46%', '74%'],
        center: ['50%', '44%'],
        padAngle: 2,
        itemStyle: { borderRadius: 8 },
        label: { show: !showCenterTotal, color: '#64748b', formatter: '{b}\n{d}%' },
        labelLine: { show: !showCenterTotal },
        emphasis: { scale: true, scaleSize: 8 },
        data
      }
    ]
  };
}

function horizontalBar(
  labels: string[],
  values: number[],
  name: string,
  from: string,
  to: string,
  reducedMotion: boolean,
  format: (value: number) => string
): EChartsCoreOption {
  return {
    ...base(reducedMotion),
    tooltip: tooltip('axis', format),
    grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true },
    xAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(148,163,184,0.16)' } },
      axisLabel: { color: '#64748b' }
    },
    yAxis: {
      type: 'category',
      data: labels,
      inverse: true,
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color: '#64748b', width: 120, overflow: 'truncate' }
    },
    series: [
      {
        name,
        type: 'bar',
        data: values,
        barMaxWidth: 18,
        showBackground: true,
        backgroundStyle: { color: 'rgba(148,163,184,0.12)', borderRadius: 9 },
        itemStyle: {
          borderRadius: [0, 9, 9, 0],
          color: new graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: from },
            { offset: 1, color: to }
          ])
        },
        emphasis: { itemStyle: { shadowBlur: 12, shadowColor: hexFade(to, 0.35) } },
        animationDelay: (index: number) => Math.min(index * 70, 420)
      }
    ]
  };
}

function treemapChart(categories: any[], reducedMotion: boolean, money: (value: number) => string): EChartsCoreOption {
  return {
    ...base(reducedMotion),
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#f8fafc' },
      formatter: (params: any) => `${params.name}<br/>${money(Number(params.value) || 0)}`
    },
    series: [
      {
        type: 'treemap',
        roam: false,
        nodeClick: false,
        breadcrumb: { show: false },
        width: '100%',
        height: '92%',
        label: { show: true, color: '#ffffff', fontWeight: 600 },
        itemStyle: { borderColor: 'rgba(255,255,255,0.85)', borderWidth: 3, gapWidth: 4, borderRadius: 8 },
        data: categories.map((item, index) => ({
          name: item.category,
          value: item.revenue,
          itemStyle: { color: COLORS[index % COLORS.length] }
        }))
      }
    ]
  };
}

function gaugeChart(value: number, name: string, color: string, reducedMotion: boolean): EChartsCoreOption {
  return {
    ...base(reducedMotion),
    series: [
      {
        type: 'gauge',
        startAngle: 210,
        endAngle: -30,
        min: 0,
        max: 100,
        radius: '88%',
        progress: {
          show: true,
          roundCap: true,
          width: 16,
          itemStyle: {
            color: new graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: hexFade(color, 0.55) },
              { offset: 1, color }
            ])
          }
        },
        axisLine: { roundCap: true, lineStyle: { width: 16, color: [[1, 'rgba(148,163,184,0.2)']] } },
        pointer: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        anchor: { show: false },
        title: { show: true, offsetCenter: [0, '32%'], color: '#64748b', fontSize: 13 },
        detail: {
          valueAnimation: !reducedMotion,
          formatter: '{value}%',
          fontSize: 28,
          fontWeight: 700,
          color: '#0f172a',
          offsetCenter: [0, '-4%']
        },
        data: [{ value, name }]
      }
    ]
  };
}

function hexFade(color: string, alpha: number): string {
  const raw = color.replace('#', '');
  const red = parseInt(raw.slice(0, 2), 16);
  const green = parseInt(raw.slice(2, 4), 16);
  const blue = parseInt(raw.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
