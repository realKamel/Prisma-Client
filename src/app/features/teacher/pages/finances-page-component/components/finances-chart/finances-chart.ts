import { DOCUMENT } from '@angular/common';
import { Component, LOCALE_ID, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgmMotionDirective } from '@scripttype/ng-motion';
import {
  ApexAxisChartSeries,
  ApexChart,
  ApexDataLabels,
  ApexGrid,
  ApexLegend,
  ApexPlotOptions,
  ApexResponsive,
  ApexStates,
  ApexStroke,
  ApexTooltip,
  ApexXAxis,
  ApexYAxis,
  ChartComponent,
} from 'ng-apexcharts';
import { merge } from 'rxjs';
import { MonthlyRevenueApiPoint } from '../../../../models/teacher-finances-response.model';

export interface ChartOptions {
  series: ApexAxisChartSeries;
  chart: ApexChart;
  xaxis: ApexXAxis;
  yaxis: ApexYAxis;
  dataLabels: ApexDataLabels;
  grid: ApexGrid;
  stroke: ApexStroke;
  tooltip: ApexTooltip;
  plotOptions: ApexPlotOptions;
  states: ApexStates;
  legend: ApexLegend;
  responsive: ApexResponsive[];
  colors: string[];
}

const CURRENCY = 'EGP';

@Component({
  selector: 'app-finances-chart',
  imports: [ChartComponent, NgmMotionDirective, TranslatePipe],
  templateUrl: './finances-chart.html',
})
export class FinancesChartComponent {
  private readonly doc = inject(DOCUMENT);
  private readonly translate = inject(TranslateService);
  private readonly locale = inject(LOCALE_ID);

  public readonly data = input.required<MonthlyRevenueApiPoint[]>();

  // Ticks when the translations change, so translated text (series name) recomputes.
  private readonly langTick = toSignal(
    merge(this.translate.onLangChange, this.translate.onTranslationChange),
    { initialValue: null },
  );

  protected readonly chartOptions = computed<ChartOptions>(() => {
    this.langTick();
    const lang = this.translate.currentLang() ?? this.locale;
    const points = this.data() ?? [];

    // ApexCharts can't read CSS variables, so they are resolved to real colors here.
    const primary = this.cssVar('--color-primary', '#8b5cf6');
    const primaryLight = this.cssVar('--color-primary-light', '#a78bfa');
    const muted = this.cssVar('--color-muted', '#9190a8');
    const border = this.cssVar('--color-border', '#2a2a3c');
    const font = this.cssVar('--font', 'inherit');

    const monthName = new Intl.DateTimeFormat(lang, { month: 'long' });
    const full = new Intl.NumberFormat(this.locale);
    const compact = new Intl.NumberFormat(this.locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
    });
    const money = new Intl.NumberFormat(this.locale, {
      style: 'currency',
      currency: CURRENCY,
      maximumFractionDigits: 0,
    });

    return {
      series: [
        {
          name: this.translate.instant('TEACHER.FINANCES.CHART.SERIES'),
          data: points.map((p) => p.amount),
        },
      ],

      // One color per bar, so the current month stands out.
      colors: points.map((p) => (p.isCurrent ? primaryLight : primary)),

      chart: {
        type: 'bar',
        height: 260,
        fontFamily: font,
        toolbar: { show: false },
        background: 'transparent',
        animations: { enabled: true, speed: 400 },
      },

      plotOptions: {
        bar: {
          borderRadius: 6,
          borderRadiusApplication: 'end',
          horizontal: false,
          columnWidth: '55%',
          distributed: true,
          dataLabels: { position: 'top' },
        },
      },

      legend: { show: false },

      stroke: { show: true, width: 2, colors: ['transparent'] },

      dataLabels: {
        enabled: true,
        formatter: (val: number) => full.format(val),
        offsetY: -20,
        style: { fontSize: '11px', fontFamily: font, colors: [muted] },
      },

      grid: {
        borderColor: border,
        strokeDashArray: 4,
        xaxis: { lines: { show: false } },
        yaxis: { lines: { show: true } },
        padding: { top: 20, right: 10, bottom: 0, left: 10 },
      },

      xaxis: {
        categories: points.map((p) => monthName.format(new Date(p.year, p.month - 1, 1))),
        axisBorder: { show: true, color: border },
        axisTicks: { show: false },
        labels: { style: { colors: muted, fontSize: '12px', fontFamily: font } },
      },

      yaxis: {
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          style: { colors: muted, fontSize: '12px', fontFamily: font },
          formatter: (val: number) => compact.format(val),
        },
      },

      tooltip: {
        theme: 'dark',
        style: { fontSize: '13px', fontFamily: font },
        y: { formatter: (val: number) => money.format(val) },
      },

      states: {
        hover: { filter: { type: 'lighten' } },
        active: { filter: { type: 'darken' } },
      },

      // Phones: no value labels above the bars, and wider bars.
      responsive: [
        {
          breakpoint: 640,
          options: {
            chart: { height: 220 },
            dataLabels: { enabled: false },
            plotOptions: { bar: { columnWidth: '70%' } },
          },
        },
      ],
    };
  });

  private cssVar(name: string, fallback: string): string {
    const root = this.doc.documentElement;
    const value = this.doc.defaultView?.getComputedStyle(root).getPropertyValue(name).trim();
    return value || fallback;
  }
}