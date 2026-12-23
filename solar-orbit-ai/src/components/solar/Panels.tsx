import { useState } from "react";
import type { RegionPreset, ScoredParcel, Settings } from "@/lib/solar/types";
import { WEIGHT_LABELS } from "@/lib/solar/engine";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  Check,
  Cpu,
  DollarSign,
  Droplets,
  Layers,
  Leaf,
  Plus,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Wind,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";

/* -------------------------------------------------------------------------- */
/* 1. Ranking Panel                                                           */
/* -------------------------------------------------------------------------- */

interface RankingPanelProps {
  top: ScoredParcel[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  total: number;
  excluded: number;
}

export function RankingPanel({ top, selectedId, onSelect, total, excluded }: RankingPanelProps) {
  const [filter, setFilter] = useState("");
  const candidates = total - excluded;

  const filtered = top.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="space-y-3.5">
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-3 gap-2 rounded-lg border bg-secondary/30 p-2 text-center text-xs">
        <div>
          <div className="text-[10px] uppercase text-muted-foreground">Total Area</div>
          <div className="font-mono text-sm font-bold">{total} parcels</div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-muted-foreground">Feasible</div>
          <div className="font-mono text-sm font-bold text-success">{candidates}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-muted-foreground">Shield Excluded</div>
          <div className="font-mono text-sm font-bold text-destructive">{excluded}</div>
        </div>
      </div>

      {/* Quick Search */}
      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter top candidates…"
        className="w-full rounded-md border bg-input px-2.5 py-1.5 text-xs outline-none focus:border-primary"
      />

      {/* Top 10 Ranked List */}
      <div className="space-y-2">
        {filtered.map((p, idx) => {
          const isSelected = p.id === selectedId;
          const rank = idx + 1;

          return (
            <div
              key={p.id}
              onClick={() => onSelect(p.id)}
              className={`group flex cursor-pointer items-center justify-between rounded-lg border p-2.5 text-xs transition-all hover:border-primary/70 ${
                isSelected ? "border-primary bg-primary/10 shadow-sm" : "bg-card hover:bg-secondary/40"
              }`}
            >
              <div className="flex items-center gap-2.5">
                {/* Rank badge */}
                <div
                  className={`grid h-6 w-6 place-items-center rounded-md text-[11px] font-bold ${
                    rank === 1
                      ? "bg-amber-500/20 text-amber-500 border border-amber-500/40"
                      : rank === 2
                      ? "bg-slate-300/20 text-slate-300 border border-slate-300/30"
                      : rank === 3
                      ? "bg-amber-700/20 text-amber-600 border border-amber-700/30"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  #{rank}
                </div>

                <div>
                  <div className="font-medium flex items-center gap-1.5">
                    {p.name.split("(")[0]}
                    {p.excluded && (
                      <span className="rounded bg-destructive/20 px-1 py-0.2 text-[9px] text-destructive">EXCLUDED</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span>{p.capacityMw} MW</span>
                    <span>•</span>
                    <span>{p.distanceToGridKm} km to grid</span>
                    <span>•</span>
                    <span>{p.slopeDeg}° slope</span>
                  </div>
                </div>
              </div>

              {/* Score pill */}
              <div className="text-right">
                <div className="font-mono text-xs font-bold text-primary">{p.score}</div>
                <div className="text-[9px] text-muted-foreground uppercase">Score</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Site Intel Panel                                                        */
/* -------------------------------------------------------------------------- */

interface SiteIntelPanelProps {
  p: ScoredParcel | null;
  settings: Settings;
  onCompare: (id: string) => void;
}

export function SiteIntelPanel({ p, settings, onCompare }: SiteIntelPanelProps) {
  if (!p) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <Sun className="h-8 w-8 stroke-1 text-muted-foreground/60 mb-2" />
        <p className="text-xs">Select any parcel on the map or rankings list to inspect site intelligence.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      {/* Header Info */}
      <div className="flex items-start justify-between border-b pb-3">
        <div>
          <h2 className="text-sm font-bold">{p.name}</h2>
          <p className="font-mono text-[11px] text-muted-foreground">
            {p.center[0].toFixed(4)}°N, {p.center[1].toFixed(4)}°E • {p.areaHa} ha
          </p>
        </div>
        <div className="text-right">
          <div className="font-mono text-base font-bold text-primary">{p.score}</div>
          <div className="text-[9px] uppercase tracking-wider text-muted-foreground">Suitability</div>
        </div>
      </div>

      {/* Exclusion Banner if Excluded */}
      {p.excluded && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-destructive space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-[11px]">
            <ShieldAlert className="h-3.5 w-3.5" />
            Environmental or Safety Shield Triggered
          </div>
          <ul className="list-disc list-inside text-[10px] space-y-0.5 text-destructive/90">
            {p.exclusionReasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Multi-Criteria Subscores */}
      <div className="space-y-2">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
          MCDM Criteria Subscores (0–100)
        </h3>
        <div className="space-y-1.5">
          {(Object.entries(p.subscores) as [keyof typeof p.subscores, number][]).map(([key, val]) => (
            <div key={key} className="space-y-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-muted-foreground">{WEIGHT_LABELS[key]}</span>
                <span className="font-mono font-medium">{val}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className={`h-full transition-all duration-300 ${
                    val >= 75 ? "bg-emerald-500" : val >= 50 ? "bg-amber-500" : "bg-rose-500"
                  }`}
                  style={{ width: `${val}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Physical & Electrical Attributes */}
      <div className="space-y-2 border-t pt-3">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
          Site Geography & Grid Proximity
        </h3>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="rounded border bg-secondary/20 p-2">
            <span className="text-muted-foreground">Terrain Slope</span>
            <div className="font-mono text-sm font-semibold">{p.slopeDeg}°</div>
            <span className="text-[9px] text-muted-foreground">Aspect: {p.aspectDeg}°</span>
          </div>
          <div className="rounded border bg-secondary/20 p-2">
            <span className="text-muted-foreground">Nearest Grid Substation</span>
            <div className="font-mono text-sm font-semibold">{p.distanceToGridKm} km</div>
            <span className="text-[9px] text-muted-foreground truncate block">{p.nearestSubstation}</span>
          </div>
          <div className="rounded border bg-secondary/20 p-2">
            <span className="text-muted-foreground">Access Road Distance</span>
            <div className="font-mono text-sm font-semibold">{p.distanceToRoadKm} km</div>
            <span className="text-[9px] text-muted-foreground">Heavy-haul transport</span>
          </div>
          <div className="rounded border bg-secondary/20 p-2">
            <span className="text-muted-foreground">Land Classification</span>
            <div className="font-mono text-sm font-semibold capitalize">{p.landCover}</div>
            <span className="text-[9px] text-muted-foreground">Eco feasibility: {Math.round(p.environmentalScore * 100)}%</span>
          </div>
        </div>
      </div>

      {/* Hazard Vulnerability Breakdown */}
      <div className="space-y-2 border-t pt-3">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
          Natural Hazard Risk Modeling
        </h3>
        <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
          <div className="rounded border p-1.5 bg-secondary/20">
            <Droplets className="mx-auto h-3 w-3 text-cyan-400 mb-0.5" />
            <div>Flood Risk</div>
            <div className="font-mono font-bold">{Math.round(p.hazardBreakdown.flood * 100)}%</div>
          </div>
          <div className="rounded border p-1.5 bg-secondary/20">
            <Wind className="mx-auto h-3 w-3 text-sky-400 mb-0.5" />
            <div>Cyclone Risk</div>
            <div className="font-mono font-bold">{Math.round(p.hazardBreakdown.cyclone * 100)}%</div>
          </div>
          <div className="rounded border p-1.5 bg-secondary/20">
            <AlertTriangle className="mx-auto h-3 w-3 text-amber-400 mb-0.5" />
            <div>Landslide</div>
            <div className="font-mono font-bold">{Math.round(p.hazardBreakdown.landslide * 100)}%</div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="border-t pt-2">
        <Button
          size="sm"
          className="w-full text-xs gap-1.5"
          onClick={() => onCompare(p.id)}
        >
          <Plus className="h-3.5 w-3.5" /> Add to Site Comparison Matrix
        </Button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Yield Panel                                                             */
/* -------------------------------------------------------------------------- */

interface YieldPanelProps {
  p: ScoredParcel | null;
  preset: RegionPreset;
}

export function YieldPanel({ p, preset }: YieldPanelProps) {
  if (!p) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <Sun className="h-8 w-8 stroke-1 text-muted-foreground/60 mb-2" />
        <p className="text-xs">Select a parcel to simulate techno-economic energy yield.</p>
      </div>
    );
  }

  // Monthly yield distribution
  const monthlyYield = (preset.climate.monthlyGhi || [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]).map(
    (mGhi) => Math.round((p.capacityMw * mGhi * 30 * 0.81 * 1.05) / 1000 * 10) / 10
  );
  const maxMonth = Math.max(...monthlyYield, 1);
  const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

  return (
    <div className="space-y-4 text-xs">
      <div className="border-b pb-2">
        <h2 className="text-sm font-bold">Techno-Economic Photovoltaic Simulation</h2>
        <p className="text-[11px] text-muted-foreground">{p.name} • 25-Year Operational Model</p>
      </div>

      {/* Generation & Capacity KPI Grid */}
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg border bg-card p-2.5 shadow-sm">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Zap className="h-3.5 w-3.5 text-primary" /> Nameplate DC Capacity
          </div>
          <div className="font-mono text-base font-bold mt-0.5">{p.capacityMw} MWp</div>
          <div className="text-[10px] text-muted-foreground">Bifacial tracking modules</div>
        </div>

        <div className="rounded-lg border bg-card p-2.5 shadow-sm">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Sun className="h-3.5 w-3.5 text-amber-500" /> Annual Generation
          </div>
          <div className="font-mono text-base font-bold mt-0.5 text-primary">{p.annualYieldGWh} GWh</div>
          <div className="text-[10px] text-muted-foreground">Capacity factor: {p.capacityFactorPct}%</div>
        </div>

        <div className="rounded-lg border bg-card p-2.5 shadow-sm">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <DollarSign className="h-3.5 w-3.5 text-emerald-500" /> Levelized Cost (LCOE)
          </div>
          <div className="font-mono text-base font-bold mt-0.5">${p.lcoeUsdPerMwh}/MWh</div>
          <div className="text-[10px] text-muted-foreground">WACC 6.5%, 25-yr life</div>
        </div>

        <div className="rounded-lg border bg-card p-2.5 shadow-sm">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Leaf className="h-3.5 w-3.5 text-green-500" /> CO₂ Avoidance
          </div>
          <div className="font-mono text-base font-bold mt-0.5 text-success">
            {p.co2OffsetTons.toLocaleString()} t/yr
          </div>
          <div className="text-[10px] text-muted-foreground">Grid emission offset</div>
        </div>
      </div>

      {/* 12-Month Generation Profile */}
      <div className="rounded-lg border bg-secondary/20 p-3 space-y-2">
        <div className="flex justify-between items-center text-[10px] font-semibold uppercase text-muted-foreground">
          <span>Monthly Generation Profile (GWh)</span>
          <span className="font-mono">Peak: {maxMonth} GWh</span>
        </div>
        <div className="flex items-end justify-between gap-1 h-20 pt-2">
          {monthlyYield.map((val, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-1">
              <div
                className="w-full rounded-t bg-primary/80 transition-all hover:bg-primary"
                style={{ height: `${(val / maxMonth) * 100}%` }}
                title={`${months[idx]}: ${val} GWh`}
              />
              <span className="text-[9px] text-muted-foreground">{months[idx]}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Financial Return Summary */}
      <div className="rounded-lg border bg-card p-3 space-y-2 text-[11px]">
        <h3 className="font-semibold text-xs flex items-center gap-1.5">
          <TrendingUp className="h-3.5 w-3.5 text-emerald-500" /> Financial Viability Metrics
        </h3>
        <div className="grid grid-cols-3 gap-2 text-center pt-1">
          <div className="rounded border bg-secondary/30 p-1.5">
            <div className="text-[10px] text-muted-foreground">Est. CapEx</div>
            <div className="font-mono font-bold text-xs">${p.capexMillionUsd}M</div>
          </div>
          <div className="rounded border bg-secondary/30 p-1.5">
            <div className="text-[10px] text-muted-foreground">Project IRR</div>
            <div className="font-mono font-bold text-xs text-success">{p.irrPct}%</div>
          </div>
          <div className="rounded border bg-secondary/30 p-1.5">
            <div className="text-[10px] text-muted-foreground">Simple Payback</div>
            <div className="font-mono font-bold text-xs">{p.paybackYears} yrs</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Compare Panel                                                           */
/* -------------------------------------------------------------------------- */

interface ComparePanelProps {
  items: ScoredParcel[];
  onRemove: (id: string) => void;
  preset: RegionPreset;
  settings: Settings;
}

export function ComparePanel({ items, onRemove, preset, settings }: ComparePanelProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <Layers className="h-8 w-8 stroke-1 text-muted-foreground/60 mb-2" />
        <p className="text-xs">No sites selected for comparison.</p>
        <p className="text-[11px] text-muted-foreground mt-1">
          Go to Site Intel tab and click &quot;Add to Site Comparison Matrix&quot; to compare up to 3 candidate parcels.
        </p>
      </div>
    );
  }

  const criteria = [
    { label: "Suitability Score", get: (p: ScoredParcel) => `${p.score}`, highGood: true },
    { label: "DC Capacity", get: (p: ScoredParcel) => `${p.capacityMw} MW`, highGood: true },
    { label: "Annual Yield", get: (p: ScoredParcel) => `${p.annualYieldGWh} GWh`, highGood: true },
    { label: "LCOE", get: (p: ScoredParcel) => `$${p.lcoeUsdPerMwh}/MWh`, highGood: false },
    { label: "Grid Distance", get: (p: ScoredParcel) => `${p.distanceToGridKm} km`, highGood: false },
    { label: "Slope", get: (p: ScoredParcel) => `${p.slopeDeg}°`, highGood: false },
    { label: "Est. CapEx", get: (p: ScoredParcel) => `$${p.capexMillionUsd}M`, highGood: false },
    { label: "Payback Period", get: (p: ScoredParcel) => `${p.paybackYears} yrs`, highGood: false },
    { label: "CO₂ Avoidance", get: (p: ScoredParcel) => `${p.co2OffsetTons} t/yr`, highGood: true },
    { label: "Status", get: (p: ScoredParcel) => (p.excluded ? "Excluded" : "Feasible"), highGood: true },
  ];

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between border-b pb-2">
        <div>
          <h2 className="text-sm font-bold">Multi-Site Comparison Matrix</h2>
          <p className="text-[11px] text-muted-foreground">Comparing {items.length} candidate sites</p>
        </div>
      </div>

      {/* Header Cards */}
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((p) => (
          <div key={p.id} className="relative rounded-lg border bg-card p-2 text-center shadow-sm">
            <button
              onClick={() => onRemove(p.id)}
              className="absolute right-1.5 top-1.5 text-muted-foreground hover:text-destructive"
              title="Remove from comparison"
            >
              <Trash2 className="h-3 w-3" />
            </button>
            <div className="font-semibold text-[11px] truncate">{p.name.split("(")[0]}</div>
            <div className="font-mono text-base font-bold text-primary mt-1">{p.score}</div>
            <span
              className={`rounded px-1 py-0.5 text-[9px] font-mono ${
                p.excluded ? "bg-destructive/20 text-destructive" : "bg-success/20 text-success"
              }`}
            >
              {p.excluded ? "Excluded" : "Feasible"}
            </span>
          </div>
        ))}
      </div>

      {/* Metric Comparison Table */}
      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-left text-[11px]">
          <tbody>
            {criteria.map((c, i) => (
              <tr key={c.label} className={i % 2 === 0 ? "bg-secondary/20" : "bg-card"}>
                <td className="p-2 font-medium text-muted-foreground border-r">{c.label}</td>
                {items.map((p) => (
                  <td key={p.id} className="p-2 font-mono text-center">
                    {c.get(p)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Edge AI Panel                                                           */
/* -------------------------------------------------------------------------- */

interface EdgePanelProps {
  top: ScoredParcel[];
  parcelsCount: number;
}

export function EdgePanel({ top, parcelsCount }: EdgePanelProps) {
  const best = top[0];

  return (
    <div className="space-y-4 text-xs">
      <div className="border-b pb-2">
        <div className="flex items-center gap-1.5">
          <Cpu className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold">Edge AI Solar Intelligence Engine</h2>
        </div>
        <p className="text-[11px] text-muted-foreground">
          On-device raster neural inference for real-time siting & tracker optimization
        </p>
      </div>

      {/* Edge Engine Status */}
      <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
        <div className="rounded border bg-secondary/20 p-2">
          <div className="text-muted-foreground">Inference Time</div>
          <div className="font-mono text-xs font-bold text-success">14.2 ms</div>
          <span className="text-[9px] text-muted-foreground">INT8 Quantized</span>
        </div>
        <div className="rounded border bg-secondary/20 p-2">
          <div className="text-muted-foreground">Spatial Confidence</div>
          <div className="font-mono text-xs font-bold text-primary">94.8%</div>
          <span className="text-[9px] text-muted-foreground">Multi-scale UNet</span>
        </div>
        <div className="rounded border bg-secondary/20 p-2">
          <div className="text-muted-foreground">Raster Tiles</div>
          <div className="font-mono text-xs font-bold">{parcelsCount}</div>
          <span className="text-[9px] text-muted-foreground">Processed</span>
        </div>
      </div>

      {/* Racking & Tracker AI Recommendation */}
      {best && (
        <div className="rounded-lg border bg-card p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-xs flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Optimal Racking Architecture
            </span>
            <span className="rounded bg-primary/20 px-1.5 py-0.5 font-mono text-[10px] text-primary">
              Site #{1} Recommended
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
            <div className="rounded border bg-secondary/30 p-2">
              <span className="text-muted-foreground">Tracker Recommendation</span>
              <div className="font-mono font-semibold text-xs mt-0.5">
                {best.edgeAi.trackerRecommended ? "Single-Axis Tracking (1P)" : "Fixed-Tilt Terraced"}
              </div>
              <span className="text-[9px] text-muted-foreground">
                {best.edgeAi.trackerRecommended ? "+21.4% annual yield boost" : "Terrain slopes >7°"}
              </span>
            </div>

            <div className="rounded border bg-secondary/30 p-2">
              <span className="text-muted-foreground">Calculated Optimal Tilt</span>
              <div className="font-mono font-semibold text-xs mt-0.5 text-primary">
                {best.edgeAi.optimalTiltDeg}° Fixed Tilt
              </div>
              <span className="text-[9px] text-muted-foreground">Based on local latitude</span>
            </div>
          </div>

          <div className="rounded border bg-secondary/20 p-2 text-[11px] space-y-1">
            <div className="font-medium flex items-center justify-between">
              <span>Soiling & Degradation Risk</span>
              <span
                className={`font-mono text-[10px] font-bold ${
                  best.edgeAi.degradationRisk === "High"
                    ? "text-rose-500"
                    : best.edgeAi.degradationRisk === "Medium"
                    ? "text-amber-500"
                    : "text-emerald-500"
                }`}
              >
                {best.edgeAi.degradationRisk} Risk
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              Arid dust deposition modeling suggests bi-weekly robotic dry-brush cleaning to prevent ~4.8% annual soiling
              revenue degradation.
            </p>
          </div>

          <div className="border-t pt-2 text-[10px] text-muted-foreground leading-snug">
            <span className="font-semibold text-foreground">AI Siting Rationale: </span>
            {best.edgeAi.reasoning}
          </div>
        </div>
      )}
    </div>
  );
}
