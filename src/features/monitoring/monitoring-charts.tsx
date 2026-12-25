"use client";

import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useLocale } from "@/i18n/use-locale";
import type { MonitoringNumberFormat } from "@/shared/content/monitoring-workbook";
import { formatMonitoringValue } from "@/shared/official-records/monitoring-evaluation";
import styles from "./monitoring.module.css";
import { monitoringUiText } from "./monitoring-ui-text";
import "apexcharts/dist/apexcharts.css";

/**
 * Charts load in the browser only: the chart library needs the DOM, and loading it separately keeps
 * other pages from carrying its file.
 */
const ApexChart = dynamic(() => import("react-apexcharts"), {
  loading: () => <div aria-hidden="true" className={styles.chartPlaceholder} />,
  ssr: false,
});

const MONITORING_SERIES_COLOR = "#5c4fd0";
const MONITORING_REACHED_COLOR = "#4776e6";
const MONITORING_NOT_REACHED_COLOR = "#e5a83c";
const MONITORING_UNAVAILABLE_COLOR = "#cfd4dc";
const TRACK_COLOR = "#e4e7ec";

/**
 * Colours of composition slices, ordered with alternating hues so two adjacent slices never look
 * alike; the number of data homes in one domain does not exceed this list.
 */
export const MONITORING_COMPOSITION_COLORS = [
  "#5c4fd0",
  "#e5a83c",
  "#3e7bfa",
  "#12a150",
  "#0ea5b7",
  "#9061c2",
] as const;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);

    const listener = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, []);

  return reduced;
}

/** The record count axis is always whole numbers; fractions mean nothing here. */
function wholeNumberLabel(value: number | string) {
  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? String(Math.round(numeric)) : String(value);
}

function baseOptions(reducedMotion: boolean): ApexOptions {
  return {
    chart: {
      // The frame around the chart already names it in the page language
      accessibility: { enabled: false },
      animations: {
        animateGradually: { delay: 150, enabled: !reducedMotion },
        dynamicAnimation: { enabled: !reducedMotion, speed: 350 },
        enabled: !reducedMotion,
        easing: "easeinout",
        speed: 800,
      },
      fontFamily: "inherit",
      toolbar: { show: false },
    },
    dataLabels: { enabled: false },
    grid: {
      borderColor: TRACK_COLOR,
      xaxis: { lines: { show: false } },
      yaxis: { lines: { show: true } },
    },
    legend: {
      fontFamily: "inherit",
      horizontalAlign: "left",
      markers: { size: 6 },
      position: "top",
    },
    states: { active: { filter: { type: "none" } } },
    tooltip: { style: { fontFamily: "inherit", fontSize: "12px" } },
  };
}

export type MonitoringDomainTargetPoint = {
  id: string;
  label: string;
  notReached: number;
  reached: number;
  unavailable: number;
};

/**
 * One stacked bar per domain. The grey segment is indicators that cannot be computed yet, not zero
 * achievement, so every domain keeps a slot ready for the calculation once its evaluator exists.
 */
export function MonitoringDomainTargetChart({
  height = 260,
  points,
}: {
  height?: number;
  points: readonly MonitoringDomainTargetPoint[];
}) {
  const ui = monitoringUiText(useLocale());
  const reducedMotion = useReducedMotion();
  const options = useMemo<ApexOptions>(() => {
    const base = baseOptions(reducedMotion);
    return {
      ...base,
      chart: {
        ...base.chart,
        selection: { enabled: false },
        stacked: true,
        toolbar: { show: false },
        zoom: {
          allowMouseWheelZoom: false,
          enabled: false,
          pinch: false,
        },
      },
      colors: [
        MONITORING_REACHED_COLOR,
        MONITORING_NOT_REACHED_COLOR,
        MONITORING_UNAVAILABLE_COLOR,
      ],
      dataLabels: {
        enabled: true,
        formatter: (value: number) =>
          value > 0 ? wholeNumberLabel(value) : "",
        style: {
          colors: ["#ffffff", "#5f3b00", "#344054"],
          fontSize: "11px",
          fontWeight: 600,
        },
      },
      fill: { opacity: 1 },
      legend: {
        ...base.legend,
        horizontalAlign: "center",
        itemMargin: { horizontal: 10, vertical: 4 },
        position: "bottom",
      },
      plotOptions: {
        bar: {
          borderRadius: 5,
          borderRadiusApplication: "end",
          columnWidth: "58%",
          horizontal: false,
        },
      },
      responsive: [
        {
          // Beside the menu the chart is too narrow for nine level domain names
          breakpoint: 1440,
          options: {
            xaxis: { labels: { rotate: -35, rotateAlways: true } },
          },
        },
        {
          breakpoint: 640,
          options: {
            dataLabels: { style: { fontSize: "10px" } },
            legend: {
              fontSize: "10px",
              itemMargin: { horizontal: 5, vertical: 3 },
            },
            plotOptions: { bar: { columnWidth: "66%" } },
            xaxis: {
              labels: {
                hideOverlappingLabels: false,
                maxHeight: 64,
                rotate: -52,
                rotateAlways: true,
                style: { fontSize: "9px" },
                trim: false,
              },
            },
          },
        },
      ],
      stroke: { show: false, width: 0 },
      tooltip: {
        ...base.tooltip,
        intersect: false,
        shared: true,
        y: {
          formatter: (value: number) =>
            `${wholeNumberLabel(value)} ${ui.common.indicatorUnit}`,
        },
      },
      xaxis: {
        axisBorder: { show: false },
        axisTicks: { show: false },
        categories: points.map((point) => point.label),
        labels: {
          hideOverlappingLabels: false,
          offsetX: 0,
          rotate: 0,
          rotateAlways: false,
          style: { colors: "#667085", fontSize: "11px" },
          trim: false,
        },
        offsetX: 0,
        tickPlacement: "on",
      },
      yaxis: {
        forceNiceScale: false,
        labels: {
          formatter: wholeNumberLabel,
          style: { colors: "#667085", fontSize: "11px" },
        },
        max: Math.max(
          1,
          ...points.map(
            (point) => point.reached + point.notReached + point.unavailable,
          ),
        ),
        min: 0,
        tickAmount: 5,
      },
    };
  }, [points, reducedMotion, ui.common.indicatorUnit]);

  const series = useMemo(
    () => [
      {
        data: points.map((point) => point.reached),
        name: ui.charts.seriesReached,
      },
      {
        data: points.map((point) => point.notReached),
        name: ui.charts.seriesNotReached,
      },
      {
        data: points.map((point) => point.unavailable),
        name: ui.charts.seriesUnavailable,
      },
    ],
    [
      points,
      ui.charts.seriesNotReached,
      ui.charts.seriesReached,
      ui.charts.seriesUnavailable,
    ],
  );

  return (
    <ApexChart height={height} options={options} series={series} type="bar" />
  );
}

type RadialChartProps = {
  centerLabel?: string;
  height?: number;
  nameOffsetY?: number;
  /** 0-1. Values above 1 are still drawn full; the achievement text states the real number. */
  share: number;
  valueLabel?: string;
  valueOffsetY?: number;
};

/** Half-circle arc for the share of indicators that reach the target. */
export function MonitoringRadialChart({
  centerLabel,
  height = 330,
  nameOffsetY = -14,
  share,
  valueLabel,
  valueOffsetY = -40,
}: RadialChartProps) {
  const ui = monitoringUiText(useLocale());
  const reducedMotion = useReducedMotion();
  const value = Math.min(Math.max(share, 0), 1) * 100;
  const options = useMemo<ApexOptions>(
    () => ({
      chart: {
        // The frame around the chart already names it in the page language
        accessibility: { enabled: false },
        animations: {
          dynamicAnimation: { enabled: !reducedMotion, speed: 350 },
          enabled: !reducedMotion,
          easing: "easeinout",
          speed: 800,
        },
        fontFamily: "inherit",
        height,
        sparkline: { enabled: true },
        type: "radialBar",
      },
      colors: [MONITORING_SERIES_COLOR],
      fill: { colors: [MONITORING_SERIES_COLOR], type: "solid" },
      labels: [centerLabel ?? ui.charts.radialFallbackLabel],
      plotOptions: {
        radialBar: {
          dataLabels: {
            name: {
              color: "#667085",
              fontSize: "12px",
              fontWeight: 500,
              offsetY: nameOffsetY,
              show: Boolean(centerLabel),
            },
            value: {
              color: "#1d2939",
              fontSize: "36px",
              fontWeight: "600",
              formatter: (val: number) => valueLabel ?? `${Math.round(val)}%`,
              offsetY: valueOffsetY,
            },
          },
          endAngle: 85,
          hollow: { size: "80%" },
          startAngle: -85,
          track: { background: TRACK_COLOR, margin: 5, strokeWidth: "100%" },
        },
      },
      stroke: { lineCap: "round" },
    }),
    [
      centerLabel,
      height,
      nameOffsetY,
      reducedMotion,
      ui.charts.radialFallbackLabel,
      valueLabel,
      valueOffsetY,
    ],
  );
  const series = useMemo(() => [Number(value.toFixed(2))], [value]);

  return (
    <ApexChart
      height={height}
      options={options}
      series={series}
      type="radialBar"
    />
  );
}

export type MonitoringCompositionSlice = {
  id: string;
  label: string;
  value: number;
};

/**
 * Composition ring for values that are really parts of one whole. The exact numbers are read from
 * the legend beside it, so the ring only shows proportion and is never the only place a number
 * appears.
 */
export function MonitoringCompositionChart({
  centerLabel,
  height = 232,
  onSelect,
  slices,
  unitLabel,
}: {
  centerLabel: string;
  height?: number;
  /** Called when a slice is pressed; without it the ring cannot be pressed. */
  onSelect?: (id: string) => void;
  slices: readonly MonitoringCompositionSlice[];
  unitLabel: string;
}) {
  const reducedMotion = useReducedMotion();
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const options = useMemo<ApexOptions>(() => {
    /*
     * The event handler is only included when the slice can be pressed. Setting the `events` key to
     * `undefined` makes the chart library overwrite its default handler with an empty value, so the
     * ring fails to draw on cards whose slices have no link.
     */
    const selectionEvents: NonNullable<ApexOptions["chart"]>["events"] =
      onSelect
        ? {
            dataPointSelection: (_event, _context, config) => {
              const index = config?.dataPointIndex;
              const slice =
                typeof index === "number" ? slices[index] : undefined;
              if (slice) onSelect(slice.id);
            },
          }
        : undefined;

    return {
      chart: {
        // The frame around the chart already names it in the page language
        accessibility: { enabled: false },
        animations: {
          animateGradually: { delay: 120, enabled: !reducedMotion },
          dynamicAnimation: { enabled: !reducedMotion, speed: 350 },
          enabled: !reducedMotion,
          easing: "easeinout",
          speed: 700,
        },
        ...(selectionEvents ? { events: selectionEvents } : {}),
        fontFamily: "inherit",
        toolbar: { show: false },
      },
      colors: [...MONITORING_COMPOSITION_COLORS],
      dataLabels: { enabled: false },
      labels: slices.map((slice) => slice.label),
      legend: { show: false },
      plotOptions: {
        pie: {
          donut: {
            labels: {
              name: {
                color: "#667085",
                fontSize: "12px",
                fontWeight: 500,
                offsetY: 18,
              },
              show: true,
              total: {
                color: "#667085",
                fontSize: "12px",
                fontWeight: 500,
                formatter: () => wholeNumberLabel(total),
                label: centerLabel,
                show: true,
                showAlways: true,
              },
              value: {
                color: "#1d2939",
                fontSize: "28px",
                fontWeight: 600,
                formatter: wholeNumberLabel,
                offsetY: -18,
              },
            },
            size: "68%",
          },
          expandOnClick: false,
        },
      },
      states: {
        active: { filter: { type: "none" } },
        hover: { filter: { type: "lighten", value: 0.12 } },
      },
      stroke: { colors: ["#ffffff"], width: 2 },
      tooltip: {
        ...baseOptions(reducedMotion).tooltip,
        y: {
          formatter: (value: number) =>
            `${wholeNumberLabel(value)} ${unitLabel}`,
        },
      },
    };
  }, [centerLabel, onSelect, reducedMotion, slices, total, unitLabel]);
  const series = useMemo(() => slices.map((slice) => slice.value), [slices]);

  return (
    <ApexChart height={height} options={options} series={series} type="donut" />
  );
}

export type MonitoringQuarterColumn = {
  id: string;
  label: string;
  value: number;
};

/**
 * Spread of official records over the four evaluation quarters. A quarter without records is drawn
 * as a zero bar because the zero is known: records exist, their dates are read, and none falls in
 * that quarter. A quarter that cannot be formed never reaches this chart.
 */
export function MonitoringQuarterChart({
  height = 240,
  columns,
  locale,
  numberFormat = "count",
  unitLabel,
}: {
  columns: readonly MonitoringQuarterColumn[];
  height?: number;
  locale: "id" | "en";
  numberFormat?: MonitoringNumberFormat;
  unitLabel: string;
}) {
  const reducedMotion = useReducedMotion();
  const options = useMemo<ApexOptions>(() => {
    const formatQuarterAxisValue = (value: number | string) => {
      const numeric = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(numeric)) return String(value);
      if (numberFormat === "count") return wholeNumberLabel(numeric);
      return formatMonitoringValue(numeric, numberFormat, locale);
    };
    const formatQuarterTooltipValue = (value: number) => {
      if (numberFormat === "currency_idr") {
        return formatMonitoringValue(value, numberFormat, locale);
      }
      if (numberFormat === "count") {
        return `${wholeNumberLabel(value)} ${unitLabel}`;
      }
      return `${formatMonitoringValue(value, numberFormat, locale)} ${unitLabel}`.trim();
    };
    const base = baseOptions(reducedMotion);
    /*
     * The record count axis may only stop at whole numbers. The number of ticks is limited by the
     * highest value so the axis for one record does not show fractions rounded into duplicate labels.
     */
    const highest = Math.max(1, ...columns.map((column) => column.value));
    const step = Math.max(1, Math.ceil(highest / 4));
    const axisMax = Math.ceil((highest + 1) / step) * step;
    return {
      ...base,
      chart: {
        ...base.chart,
        toolbar: { show: false },
        zoom: { allowMouseWheelZoom: false, enabled: false, pinch: false },
      },
      colors: [MONITORING_SERIES_COLOR],
      dataLabels: {
        enabled: true,
        formatter: (value: number) =>
          value > 0 ? formatQuarterAxisValue(value) : "",
        offsetY: -22,
        style: { colors: ["#344054"], fontSize: "12px", fontWeight: 600 },
      },
      fill: { opacity: 1 },
      legend: { show: false },
      plotOptions: {
        bar: {
          borderRadius: 6,
          borderRadiusApplication: "end",
          columnWidth: "32%",
          dataLabels: { position: "top" },
          horizontal: false,
        },
      },
      stroke: { show: false, width: 0 },
      tooltip: {
        ...base.tooltip,
        y: {
          formatter: formatQuarterTooltipValue,
        },
      },
      xaxis: {
        axisBorder: { show: false },
        axisTicks: { show: false },
        categories: columns.map((column) => column.label),
        labels: { style: { colors: "#667085", fontSize: "12px" } },
        tickPlacement: "on",
      },
      yaxis: {
        forceNiceScale: false,
        labels: {
          formatter: formatQuarterAxisValue,
          style: { colors: "#667085", fontSize: "11px" },
        },
        max: axisMax,
        min: 0,
        tickAmount: axisMax / step,
      },
    };
  }, [columns, locale, numberFormat, reducedMotion, unitLabel]);
  const series = useMemo(
    () => [{ data: columns.map((column) => column.value), name: unitLabel }],
    [columns, unitLabel],
  );

  return (
    <ApexChart height={height} options={options} series={series} type="bar" />
  );
}
