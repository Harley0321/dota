import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { X } from 'lucide-react';
import type { WaveGoldEntry } from '../game/types';

interface GoldIncomeHudProps {
  goldByWave: WaveGoldEntry[];
  currentWave: number;
}

export const GoldIncomeHud: React.FC<GoldIncomeHudProps> = React.memo(({
  goldByWave,
  currentWave,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [hoveredWave, setHoveredWave] = useState<number | null>(null);

  const summary = useMemo(() => {
    let totalEarned = 0;
    let bestWave = 0;
    let bestAmount = 0;
    for (const entry of goldByWave) {
      totalEarned += entry.totalGold;
      if (entry.totalGold > bestAmount) {
        bestAmount = entry.totalGold;
        bestWave = entry.wave;
      }
    }
    const activeEntry =
      currentWave >= 1 ? goldByWave[currentWave - 1] ?? null : null;
    return {
      totalEarned,
      bestWave,
      bestAmount,
      currentWaveGold: activeEntry?.totalGold ?? 0,
    };
  }, [goldByWave, currentWave]);

  // Compact inline HUD spark-bar + D3 trend line geometry
  const spark = useMemo(() => {
    const w = 84;
    const h = 20;
    const maxVal = Math.max(80, d3.max(goldByWave, (d) => d.totalGold) ?? 80);

    const x = d3
      .scaleBand<number>()
      .domain(goldByWave.map((d) => d.wave))
      .range([1, w - 1])
      .paddingInner(0.24);

    const y = d3.scaleLinear().domain([0, maxVal]).range([h - 2, 2]);

    const earnedPoints = goldByWave.filter(
      (d) => d.wave <= currentWave || d.totalGold > 0,
    );
    const lineGen = d3
      .line<WaveGoldEntry>()
      .x((d) => (x(d.wave) ?? 0) + x.bandwidth() / 2)
      .y((d) => y(d.totalGold))
      .curve(d3.curveMonotoneX);

    return {
      w,
      h,
      x,
      y,
      trendPath: earnedPoints.length >= 2 ? lineGen(earnedPoints) ?? '' : '',
    };
  }, [goldByWave, currentWave]);

  // Expanded D3 breakdown chart geometry (skip computation while collapsed)
  const detail = useMemo(() => {
    if (!expanded) return null;
    const w = 304;
    const h = 116;
    const pad = { top: 10, right: 8, bottom: 20, left: 32 };
    const maxVal = Math.max(100, d3.max(goldByWave, (d) => d.totalGold) ?? 100);

    const x = d3
      .scaleBand<number>()
      .domain(goldByWave.map((d) => d.wave))
      .range([pad.left, w - pad.right])
      .paddingInner(0.26);

    const y = d3.scaleLinear().domain([0, maxVal]).nice(3).range([h - pad.bottom, pad.top]);

    const earnedPoints = goldByWave.filter(
      (d) => d.wave <= currentWave || d.totalGold > 0,
    );

    const lineGen = d3
      .line<WaveGoldEntry>()
      .x((d) => (x(d.wave) ?? 0) + x.bandwidth() / 2)
      .y((d) => y(d.totalGold))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<WaveGoldEntry>()
      .x((d) => (x(d.wave) ?? 0) + x.bandwidth() / 2)
      .y0(h - pad.bottom)
      .y1((d) => y(d.totalGold))
      .curve(d3.curveMonotoneX);

    return {
      w,
      h,
      pad,
      x,
      y,
      ticks: y.ticks(3),
      linePath: earnedPoints.length >= 2 ? lineGen(earnedPoints) ?? '' : '',
      areaPath: earnedPoints.length >= 2 ? areaGen(earnedPoints) ?? '' : '',
    };
  }, [expanded, goldByWave, currentWave]);

  const inspectedWaveNum =
    hoveredWave ?? (currentWave >= 1 ? currentWave : 1);
  const inspectedEntry =
    goldByWave[inspectedWaveNum - 1] ?? goldByWave[0];

  return (
    <div className="relative pointer-events-auto">
      {/* Compact Always-Visible HUD D3 Income Trigger */}
      <button
        type="button"
        tabIndex={-1}
        aria-expanded={expanded}
        aria-label={`Gold income per wave chart, total earned ${summary.totalEarned} gold`}
        title="Gold income per wave (click for breakdown)"
        onClick={(e) => {
          e.currentTarget.blur();
          setExpanded((prev) => !prev);
        }}
        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 shadow-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          expanded
            ? 'border-amber-400/70 bg-[#121926]'
            : 'border-amber-500/25 bg-[#0c1018]/92 hover:border-amber-400/50'
        }`}
      >
        {/* Live D3 Spark-Bar SVG visible on HUD */}
        <svg
          width={spark.w}
          height={spark.h}
          viewBox={`0 0 ${spark.w} ${spark.h}`}
          className="w-14 h-4 sm:w-[84px] sm:h-[20px] shrink-0"
          aria-hidden="true"
        >
          {goldByWave.map((d) => {
            const bx = spark.x(d.wave) ?? 0;
            const bw = spark.x.bandwidth();
            const isCurrent = d.wave === currentWave;
            const totalY = spark.y(d.totalGold);
            const bonusY = spark.y(d.bonusGold);
            const totalBarH = Math.max(0, spark.h - 2 - totalY);
            const bonusH = Math.max(0, spark.h - 2 - bonusY);
            const bountyH = Math.max(0, totalBarH - bonusH);

            return (
              <g key={d.wave}>
                {/* Track slot */}
                <rect
                  x={bx}
                  y={2}
                  width={bw}
                  height={spark.h - 4}
                  rx={1}
                  fill={isCurrent ? 'rgba(245, 158, 11, 0.14)' : 'rgba(148, 163, 184, 0.1)'}
                />
                {/* Bounty segment (amber) */}
                {bountyH > 0 && (
                  <rect
                    x={bx}
                    y={totalY}
                    width={bw}
                    height={bountyH}
                    rx={1}
                    fill="#f59e0b"
                  />
                )}
                {/* Clear bonus segment (emerald) */}
                {bonusH > 0 && (
                  <rect
                    x={bx}
                    y={bonusY}
                    width={bw}
                    height={bonusH}
                    rx={1}
                    fill="#10b981"
                  />
                )}
              </g>
            );
          })}
          {spark.trendPath && (
            <path
              d={spark.trendPath}
              fill="none"
              stroke="#fde68a"
              strokeWidth={1.25}
              strokeOpacity={0.85}
            />
          )}
        </svg>

        <div className="flex items-baseline gap-1 leading-none">
          <span className="hidden md:inline text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
            Earned
          </span>
          <span className="font-mono-num text-[11px] sm:text-xs font-bold text-amber-300 hud-text-stroke">
            +{summary.totalEarned}g
          </span>
        </div>
      </button>

      {/* Expandable D3 Gold Income Per Wave Breakdown */}
      {expanded && detail && (
        <div
          role="region"
          aria-label="Gold Income Per Wave Chart"
          className="animate-modal-in fixed sm:absolute left-1.5 sm:left-0 top-[74px] sm:top-full sm:mt-1.5 z-30 w-[328px] max-w-[calc(100vw-12px)] rounded-xl border border-amber-500/40 bg-[#0c1018]/96 backdrop-blur-md p-3 text-slate-100 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-100">
                Gold Income Per Wave
              </div>
              <div className="text-[10px] text-slate-400">
                Creep bounties + clear bonuses
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Close gold income chart"
              className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Summary Stat Tiles */}
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <div className="rounded border border-slate-800 bg-[#080b12] px-2 py-1">
              <div className="text-[9px] font-semibold uppercase text-slate-400">
                Total
              </div>
              <div className="font-mono-num text-xs font-bold text-amber-300">
                +{summary.totalEarned}g
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-[#080b12] px-2 py-1">
              <div className="text-[9px] font-semibold uppercase text-slate-400">
                Wave {currentWave || 1}
              </div>
              <div className="font-mono-num text-xs font-bold text-emerald-300">
                +{summary.currentWaveGold}g
              </div>
            </div>
            <div className="rounded border border-slate-800 bg-[#080b12] px-2 py-1">
              <div className="text-[9px] font-semibold uppercase text-slate-400">
                Best {summary.bestWave > 0 ? `W${summary.bestWave}` : '—'}
              </div>
              <div className="font-mono-num text-xs font-bold text-slate-100">
                +{summary.bestAmount}g
              </div>
            </div>
          </div>

          {/* Detailed D3 SVG Chart */}
          <div className="mt-2 rounded border border-slate-800/90 bg-[#080b12] p-1">
            <svg
              width={detail.w}
              height={detail.h}
              viewBox={`0 0 ${detail.w} ${detail.h}`}
              className="w-full h-auto block"
              role="img"
              aria-label={`Bar chart of gold earned across waves 1 to ${goldByWave.length}`}
            >
              {/* Y-Axis Gridlines & Ticks */}
              {detail.ticks.map((tick) => {
                const ty = detail.y(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={detail.pad.left}
                      x2={detail.w - detail.pad.right}
                      y1={ty}
                      y2={ty}
                      stroke="rgba(148, 163, 184, 0.14)"
                      strokeDasharray="2 2"
                    />
                    <text
                      x={detail.pad.left - 4}
                      y={ty + 3}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* D3 Area Fill */}
              {detail.areaPath && (
                <path
                  d={detail.areaPath}
                  fill="rgba(245, 158, 11, 0.12)"
                />
              )}

              {/* Stacked Bars per Wave */}
              {goldByWave.map((d) => {
                const bx = detail.x(d.wave) ?? 0;
                const bw = detail.x.bandwidth();
                const baseY = detail.h - detail.pad.bottom;
                const totalY = detail.y(d.totalGold);
                const bonusY = detail.y(d.bonusGold);
                const bonusH = Math.max(0, baseY - bonusY);
                const totalH = Math.max(0, baseY - totalY);
                const bountyH = Math.max(0, totalH - bonusH);
                const isSelected = d.wave === inspectedWaveNum;
                const isCurrent = d.wave === currentWave;

                return (
                  <g
                    key={d.wave}
                    onMouseEnter={() => setHoveredWave(d.wave)}
                    onClick={() => setHoveredWave(d.wave)}
                    className="cursor-pointer"
                  >
                    {/* Hit area + background bar slot */}
                    <rect
                      x={bx}
                      y={detail.pad.top}
                      width={bw}
                      height={baseY - detail.pad.top}
                      rx={2}
                      fill={
                        isCurrent
                          ? 'rgba(245, 158, 11, 0.08)'
                          : 'rgba(148, 163, 184, 0.05)'
                      }
                      stroke={
                        isSelected
                          ? 'rgba(251, 191, 36, 0.45)'
                          : 'transparent'
                      }
                      strokeWidth={1}
                    />
                    {bountyH > 0 && (
                      <rect
                        x={bx}
                        y={totalY}
                        width={bw}
                        height={bountyH}
                        rx={1.5}
                        fill="#f59e0b"
                      />
                    )}
                    {bonusH > 0 && (
                      <rect
                        x={bx}
                        y={bonusY}
                        width={bw}
                        height={bonusH}
                        rx={1.5}
                        fill="#10b981"
                      />
                    )}
                    <text
                      x={bx + bw / 2}
                      y={detail.h - 6}
                      textAnchor="middle"
                      fill={isSelected ? '#fbbf24' : '#94a3b8'}
                      fontSize="9"
                      fontWeight={isSelected ? '700' : '500'}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      W{d.wave}
                    </text>
                  </g>
                );
              })}

              {/* D3 Trend Line */}
              {detail.linePath && (
                <path
                  d={detail.linePath}
                  fill="none"
                  stroke="#fde68a"
                  strokeWidth={1.6}
                />
              )}
            </svg>
          </div>

          {/* Inspected Wave Breakdown & Legend */}
          <div className="mt-2 flex items-center justify-between gap-2 text-[10px]">
            <div className="font-mono-num text-slate-200">
              <span className="font-bold text-amber-300">W{inspectedEntry.wave}</span>
              {': '}
              <span>+{inspectedEntry.totalGold}g</span>
              <span className="text-slate-400">
                {' '}({inspectedEntry.bountyGold} kill · {inspectedEntry.bonusGold} bonus)
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-xs bg-amber-500" aria-hidden="true" />
                Kill
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-xs bg-emerald-500" aria-hidden="true" />
                Bonus
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
