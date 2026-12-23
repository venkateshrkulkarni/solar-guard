import { useMemo, useState, useRef } from "react";
import type { BBox, Infrastructure, ScoredParcel } from "@/lib/solar/types";
import { Maximize2, Minus, Plus, Zap } from "lucide-react";

export type MapLayer = "suitability" | "environment" | "hazard";

interface SiteMapProps {
  bbox: BBox;
  parcels: ScoredParcel[];
  infra: Infrastructure;
  selectedId: string | null;
  onSelect: (id: string) => void;
  layer: MapLayer;
  showInfra: boolean;
  showExcluded: boolean;
  onViewChange: (b: BBox) => void;
}

export default function SiteMap({
  bbox,
  parcels,
  infra,
  selectedId,
  onSelect,
  layer,
  showInfra,
  showExcluded,
  onViewChange,
}: SiteMapProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const latSpan = bbox.north - bbox.south;
  const lngSpan = bbox.east - bbox.west;

  // Coordinate projections: Lat/Lng -> SVG coordinates (0 - 1000)
  const project = (lat: number, lng: number): [number, number] => {
    const x = ((lng - bbox.west) / (lngSpan || 1)) * 1000;
    const y = ((bbox.north - lat) / (latSpan || 1)) * 800;
    return [x, y];
  };

  const getCellFill = (p: ScoredParcel) => {
    if (p.excluded) {
      return "rgba(239, 68, 68, 0.25)";
    }

    if (layer === "suitability") {
      if (p.score >= 82) return "rgba(16, 185, 129, 0.85)"; // vibrant emerald
      if (p.score >= 70) return "rgba(52, 211, 153, 0.75)"; // emerald light
      if (p.score >= 58) return "rgba(245, 158, 11, 0.75)"; // amber
      return "rgba(249, 115, 22, 0.65)"; // orange
    }

    if (layer === "environment") {
      const s = p.environmentalScore;
      if (s >= 0.8) return "rgba(34, 197, 94, 0.85)";
      if (s >= 0.5) return "rgba(234, 179, 8, 0.75)";
      return "rgba(239, 68, 68, 0.75)";
    }

    // Hazard layer
    const h = p.hazardRiskScore;
    if (h <= 0.25) return "rgba(6, 182, 212, 0.85)"; // safe cyan
    if (h <= 0.5) return "rgba(245, 158, 11, 0.75)"; // moderate amber
    return "rgba(244, 63, 94, 0.85)"; // high risk rose
  };

  const getCellStroke = (p: ScoredParcel) => {
    if (p.id === selectedId) return "#f59e0b";
    if (p.excluded) return "rgba(239, 68, 68, 0.6)";
    return "rgba(255, 255, 255, 0.15)";
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const newPan = { x: e.clientX - dragStart.x, y: e.clientY - dragStart.y };
    setPan(newPan);
  };

  const handleMouseUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    notifyViewChange(zoom, pan);
  };

  const handleZoom = (delta: number) => {
    const newZoom = Math.min(3.5, Math.max(0.7, zoom + delta));
    setZoom(newZoom);
    notifyViewChange(newZoom, pan);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    onViewChange(bbox);
  };

  const notifyViewChange = (currZoom: number, currPan: { x: number; y: number }) => {
    const latDelta = (latSpan / currZoom) * 0.45;
    const lngDelta = (lngSpan / currZoom) * 0.45;
    const centerLat = (bbox.north + bbox.south) / 2 - (currPan.y / 800) * latSpan;
    const centerLng = (bbox.east + bbox.west) / 2 + (currPan.x / 1000) * lngSpan;

    onViewChange({
      north: centerLat + latDelta,
      south: centerLat - latDelta,
      east: centerLng + lngDelta,
      west: centerLng - lngDelta,
    });
  };

  const hoveredParcel = useMemo(() => parcels.find((p) => p.id === hoveredId), [parcels, hoveredId]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none overflow-hidden bg-[#0d131f] cursor-grab active:cursor-grabbing"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Zoom / View controls */}
      <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-1 rounded-md border bg-card/90 p-1 shadow-md backdrop-blur">
        <button
          onClick={() => handleZoom(0.3)}
          className="grid h-7 w-7 place-items-center rounded hover:bg-secondary text-foreground"
          title="Zoom in"
          aria-label="Zoom in"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          onClick={() => handleZoom(-0.3)}
          className="grid h-7 w-7 place-items-center rounded hover:bg-secondary text-foreground"
          title="Zoom out"
          aria-label="Zoom out"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          onClick={resetView}
          className="grid h-7 w-7 place-items-center rounded hover:bg-secondary text-foreground"
          title="Reset View"
          aria-label="Reset View"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Hover preview tooltip */}
      {hoveredParcel && (
        <div className="pointer-events-none absolute bottom-4 right-4 z-[1000] max-w-xs rounded-lg border bg-card/95 p-2.5 text-xs shadow-xl backdrop-blur">
          <div className="flex items-center justify-between gap-3 font-semibold">
            <span>{hoveredParcel.name}</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-mono ${
                hoveredParcel.excluded ? "bg-destructive/20 text-destructive" : "bg-primary/20 text-primary"
              }`}
            >
              {hoveredParcel.excluded ? "EXCLUDED" : `Score ${hoveredParcel.score}`}
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <div>Irradiance: <span className="font-mono text-foreground">{hoveredParcel.localGhi} kWh/m²/d</span></div>
            <div>Slope: <span className="font-mono text-foreground">{hoveredParcel.slopeDeg}°</span></div>
            <div>Grid Dist: <span className="font-mono text-foreground">{hoveredParcel.distanceToGridKm} km</span></div>
            <div>Capacity: <span className="font-mono text-foreground">{hoveredParcel.capacityMw} MW</span></div>
          </div>
          {hoveredParcel.excluded && hoveredParcel.exclusionReasons[0] && (
            <p className="mt-1.5 text-[10px] text-destructive leading-tight">
              Reason: {hoveredParcel.exclusionReasons[0]}
            </p>
          )}
        </div>
      )}

      {/* SVG Map Canvas */}
      <svg
        viewBox="0 0 1000 800"
        className="h-full w-full transition-transform duration-75 ease-out"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "center center",
        }}
      >
        <defs>
          {/* Hatched pattern for exclusion zones */}
          <pattern id="excludedHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#ef4444" strokeWidth="1.8" strokeOpacity="0.45" />
          </pattern>
          {/* Subtle grid background */}
          <pattern id="topoGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255, 255, 255, 0.04)" strokeWidth="1" />
          </pattern>
        </defs>

        <rect width="1000" height="800" fill="url(#topoGrid)" />

        {/* Parcels Grid */}
        <g id="parcels-layer">
          {parcels.map((p) => {
            if (p.excluded && !showExcluded) return null;

            const [x1, y1] = project(p.bbox.north, p.bbox.west);
            const [x2, y2] = project(p.bbox.south, p.bbox.east);
            const w = Math.max(2, Math.abs(x2 - x1));
            const h = Math.max(2, Math.abs(y2 - y1));
            const isSelected = p.id === selectedId;

            return (
              <g
                key={p.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(p.id);
                }}
                onMouseEnter={() => setHoveredId(p.id)}
                onMouseLeave={() => setHoveredId(null)}
                className="cursor-pointer transition-all duration-150"
              >
                {/* Parcel Base Cell */}
                <rect
                  x={x1}
                  y={y1}
                  width={w}
                  height={h}
                  fill={getCellFill(p)}
                  stroke={getCellStroke(p)}
                  strokeWidth={isSelected ? 3 : 1}
                  rx={2}
                  className="hover:opacity-90"
                />

                {/* Diagonal stripes on excluded parcels */}
                {p.excluded && (
                  <rect
                    x={x1}
                    y={y1}
                    width={w}
                    height={h}
                    fill="url(#excludedHatch)"
                    pointerEvents="none"
                    rx={2}
                  />
                )}

                {/* Selected pulsing ring */}
                {isSelected && (
                  <rect
                    x={x1 - 2}
                    y={y1 - 2}
                    width={w + 4}
                    height={h + 4}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="4 2"
                    pointerEvents="none"
                    rx={4}
                  />
                )}

                {/* Score text overlay */}
                <text
                  x={x1 + w / 2}
                  y={y1 + h / 2 + 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={w > 60 ? 11 : 9}
                  fontWeight={isSelected ? "bold" : "normal"}
                  pointerEvents="none"
                  className="drop-shadow-sm font-mono opacity-80"
                >
                  {p.excluded ? "✕" : Math.round(p.score)}
                </text>
              </g>
            );
          })}
        </g>

        {/* Infrastructure Overlays (Grid lines, substations, roads) */}
        {showInfra && (
          <g id="infra-layer" pointerEvents="none">
            {/* Roads */}
            {infra.roads.map((rd) => {
              const d = rd.points
                .map((pt, i) => {
                  const [px, py] = project(pt[0], pt[1]);
                  return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
                })
                .join(" ");

              return (
                <path
                  key={rd.id}
                  d={d}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth={rd.type === "highway" ? 2.5 : 1.5}
                  strokeDasharray="4 3"
                  strokeOpacity="0.75"
                />
              );
            })}

            {/* Transmission lines */}
            {infra.transmissionLines.map((tx) => {
              const d = tx.points
                .map((pt, i) => {
                  const [px, py] = project(pt[0], pt[1]);
                  return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
                })
                .join(" ");

              return (
                <g key={tx.id}>
                  {/* Glowing halo */}
                  <path d={d} fill="none" stroke="#06b6d4" strokeWidth={4} strokeOpacity="0.3" />
                  <path d={d} fill="none" stroke="#38bdf8" strokeWidth={1.8} strokeOpacity="0.9" />
                </g>
              );
            })}

            {/* Substations */}
            {infra.substations.map((sub) => {
              const [sx, sy] = project(sub.lat, sub.lng);
              return (
                <g key={sub.id} transform={`translate(${sx}, ${sy})`} pointerEvents="auto">
                  <rect
                    x={-7}
                    y={-7}
                    width={14}
                    height={14}
                    transform="rotate(45)"
                    fill="#0ea5e9"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                    className="drop-shadow-md cursor-pointer"
                  />
                  <Zap className="h-2.5 w-2.5 -translate-x-1.5 -translate-y-1.5 text-white" />
                  <text
                    x={10}
                    y={3}
                    fill="#38bdf8"
                    fontSize={9}
                    fontWeight="600"
                    className="drop-shadow font-mono"
                  >
                    {sub.voltageKv}kV
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
