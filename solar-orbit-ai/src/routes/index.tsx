import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { Loader2, MapPin, Radio, Search, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ComparePanel, EdgePanel, RankingPanel, SiteIntelPanel, YieldPanel } from "@/components/solar/Panels";
import type { MapLayer } from "@/components/solar/SiteMap";
import { DEFAULT_SETTINGS, WEIGHT_LABELS, generateParcels, normalizeWeights, scoreParcels, topParcels } from "@/lib/solar/engine";
import { fetchNasaPower, fetchOverpass, geocode, presetBBox, syntheticInfrastructure } from "@/lib/solar/data";
import { PRESETS, genericPreset } from "@/lib/solar/presets";
import type { BBox, Climate, Infrastructure, RegionPreset, Season, Settings, Weights } from "@/lib/solar/types";
import { cn } from "@/lib/utils";

const SiteMap = lazy(() => import("@/components/solar/SiteMap"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SolarOrbit AI — Global Renewable Energy Siting" },
      { name: "description", content: "Find, explain and rank the best solar farm sites anywhere on Earth with irradiance, terrain, grid, environment and hazard intelligence." },
      { property: "og:title", content: "SolarOrbit AI — Global Renewable Energy Siting" },
      { property: "og:description", content: "Where to build, why it's better, and how much it could generate — for any region in the world." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5 border-b px-4 py-3">
      <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between text-xs">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function Range({ label, value, min, max, step = 1, unit = "", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs"><span>{label}</span><span className="font-mono text-primary">{value}{unit}</span></div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0] ?? value)} />
    </div>
  );
}

function Index() {
  const [preset, setPreset] = useState<RegionPreset>(PRESETS[4]!);
  const [bbox, setBbox] = useState<BBox>(presetBBox(PRESETS[4]!));
  const [climate, setClimate] = useState<Climate>({ ...PRESETS[4]!.climate, source: "Cached preset" });
  const [infra, setInfra] = useState<Infrastructure>(() => syntheticInfrastructure(presetBBox(PRESETS[4]!), PRESETS[4]!.id));
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [layer, setLayer] = useState<MapLayer>("suitability");
  const [showInfra, setShowInfra] = useState(true);
  const [showExcluded, setShowExcluded] = useState(true);
  const [compare, setCompare] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [tab, setTab] = useState("rank");
  const [view, setView] = useState<BBox | null>(null);

  const loadRegion = async (p: RegionPreset, b?: BBox) => {
    const box = b ?? presetBBox(p);
    setPreset(p); setBbox(box); setSelectedId(null); setCompare([]);
    setInfra(syntheticInfrastructure(box, p.id + p.center.join()));
    setClimate({ ...p.climate, source: "Cached preset" });
    setBusy("Fetching NASA POWER irradiance…");
    const c = await fetchNasaPower((box.north + box.south) / 2, (box.east + box.west) / 2, p);
    setClimate(c); setBusy(null);
  };

  useEffect(() => { void loadRegion(PRESETS[4]!); }, []);

  const parcels = useMemo(() => generateParcels(preset, climate, infra, bbox, settings.season), [preset, climate, infra, bbox, settings.season]);
  const scored = useMemo(() => scoreParcels(parcels, settings), [parcels, settings]);
  const top = useMemo(() => topParcels(scored, 10), [scored]);
  const selected = scored.find((p) => p.id === selectedId) ?? null;
  const excludedCount = scored.filter((p) => p.excluded).length;
  const normW = normalizeWeights(settings.weights);

  useEffect(() => { if (!selectedId && top[0]) setSelectedId(top[0].id); }, [top, selectedId]);

  const setW = (k: keyof Weights, v: number) => setSettings((s) => ({ ...s, weights: { ...s.weights, [k]: v } }));
  const select = (id: string) => { setSelectedId(id); setTab("intel"); };

  const onSearch = async () => {
    if (!query.trim()) return;
    setBusy("Geocoding…");
    const g = await geocode(query);
    if (!g) { setBusy("Location not found"); setTimeout(() => setBusy(null), 1500); return; }
    await loadRegion(genericPreset(g.name, g.lat, g.lng));
  };
  const onCoords = async () => {
    const [a, b] = coords.split(",").map((s) => Number(s.trim()));
    if (a === undefined || b === undefined || !Number.isFinite(a) || !Number.isFinite(b)) return;
    await loadRegion(genericPreset(`${a.toFixed(2)}, ${b.toFixed(2)}`, a, b));
  };
  const useView = async () => {
    if (!view) return;
    const span = Math.min(1.2, Math.max(view.north - view.south, view.east - view.west));
    const c: [number, number] = [(view.north + view.south) / 2, (view.east + view.west) / 2];
    const p = { ...genericPreset("Custom map area", c[0], c[1]), ...(preset.id !== "custom" ? { ...preset, id: preset.id + "-v", center: c } : {}) };
    await loadRegion(p, { south: c[0] - span / 2, north: c[0] + span / 2, west: c[1] - span / 2, east: c[1] + span / 2 });
  };
  const liveOsm = async () => {
    setBusy("Querying OpenStreetMap power grid & roads…");
    const r = await fetchOverpass(bbox);
    if (r) setInfra(r);
    setBusy(r ? null : "Overpass unavailable — keeping preset grid");
    if (!r) setTimeout(() => setBusy(null), 2500);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-md bg-sun shadow-glow"><Sun className="h-4.5 w-4.5 text-primary-foreground" /></div>
          <div>
            <h1 className="text-sm font-bold leading-tight tracking-tight">SolarOrbit AI</h1>
            <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Global Renewable Energy Intelligence</p>
          </div>
        </div>
        <div className="hidden items-center gap-3 text-[11px] text-muted-foreground md:flex">
          {busy && <span className="flex items-center gap-1.5 text-primary"><Loader2 className="h-3 w-3 animate-spin" />{busy}</span>}
          <span className="font-mono">{preset.name}{preset.country ? `, ${preset.country}` : ""}</span>
          <span className={cn("rounded border px-1.5 py-0.5", climate.source.includes("live") && "border-success/50 text-success")}>{climate.source}</span>
          <span className={cn("rounded border px-1.5 py-0.5", infra.source.includes("live") && "border-success/50 text-success")}>{infra.source}</span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-72 shrink-0 overflow-y-auto border-r bg-sidebar">
          <Section title="Region">
            <div className="flex gap-1.5">
              <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onSearch()} placeholder="Search any place…" className="min-w-0 flex-1 rounded-md border bg-input px-2 py-1.5 text-xs outline-none focus:border-primary" />
              <Button size="icon" variant="outline" className="h-8 w-8" onClick={onSearch} aria-label="Search"><Search className="h-3.5 w-3.5" /></Button>
            </div>
            <div className="flex gap-1.5">
              <input value={coords} onChange={(e) => setCoords(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onCoords()} placeholder="lat, lon" className="min-w-0 flex-1 rounded-md border bg-input px-2 py-1.5 font-mono text-xs outline-none focus:border-primary" />
              <Button size="icon" variant="outline" className="h-8 w-8" onClick={onCoords} aria-label="Go to coordinates"><MapPin className="h-3.5 w-3.5" /></Button>
            </div>
            <div className="flex flex-wrap gap-1">
              {PRESETS.map((p) => (
                <button key={p.id} onClick={() => loadRegion(p)} className={cn("rounded border px-2 py-0.5 text-[11px] transition hover:border-primary", preset.id === p.id && "border-primary bg-primary/10 text-primary")}>{p.name}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={useView}>Analyse map view</Button>
              <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={liveOsm}><Radio className="h-3 w-3" />Live OSM grid</Button>
            </div>
            <p className="text-[10px] leading-snug text-muted-foreground">OSM grid coverage varies by country; preset infrastructure is used when live data is missing.</p>
          </Section>

          <Section title="Season">
            <div className="grid grid-cols-3 gap-1">
              {([["annual", "Annual"], ["summer", "Peak summer"], ["wet", "Wet/Monsoon"]] as [Season, string][]).map(([k, l]) => (
                <button key={k} onClick={() => setSettings((s) => ({ ...s, season: k }))} className={cn("rounded border px-1 py-1 text-[11px]", settings.season === k && "border-primary bg-primary/10 text-primary")}>{l}</button>
              ))}
            </div>
          </Section>

          <Section title="Environmental protection shield">
            <Toggle label="Protected forests" checked={settings.shield.forest} onChange={(v) => setSettings((s) => ({ ...s, shield: { ...s.shield, forest: v } }))} />
            <Toggle label="Water bodies & wetlands" checked={settings.shield.water} onChange={(v) => setSettings((s) => ({ ...s, shield: { ...s.shield, water: v } }))} />
            <Toggle label="Dense urban areas" checked={settings.shield.urban} onChange={(v) => setSettings((s) => ({ ...s, shield: { ...s.shield, urban: v } }))} />
            <Toggle label="Extreme slopes (>15°)" checked={settings.shield.slope} onChange={(v) => setSettings((s) => ({ ...s, shield: { ...s.shield, slope: v } }))} />
            <Toggle label="Environmentally infeasible land" checked={settings.envShield} onChange={(v) => setSettings((s) => ({ ...s, envShield: v }))} />
            <Range label="Min. environmental feasibility" value={Math.round(settings.envMinScore * 100)} min={0} max={80} unit="%" onChange={(v) => setSettings((s) => ({ ...s, envMinScore: v / 100 }))} />
          </Section>

          <Section title="Natural hazard shield">
            <Toggle label="Exclude flood-prone zones" checked={settings.hazardShield.flood} onChange={(v) => setSettings((s) => ({ ...s, hazardShield: { ...s.hazardShield, flood: v } }))} />
            <Toggle label="Exclude cyclone-prone zones" checked={settings.hazardShield.cyclone} onChange={(v) => setSettings((s) => ({ ...s, hazardShield: { ...s.hazardShield, cyclone: v } }))} />
            <Toggle label="Exclude landslide-prone zones" checked={settings.hazardShield.landslide} onChange={(v) => setSettings((s) => ({ ...s, hazardShield: { ...s.hazardShield, landslide: v } }))} />
            <Range label="Risk exclusion threshold" value={Math.round(settings.hazardThreshold * 100)} min={20} max={95} unit="%" onChange={(v) => setSettings((s) => ({ ...s, hazardThreshold: v / 100 }))} />
          </Section>

          <Section title="Constraints">
            <Range label="Max slope" value={settings.maxSlope} min={3} max={30} unit="°" onChange={(v) => setSettings((s) => ({ ...s, maxSlope: v }))} />
            <Range label="Max grid distance" value={settings.maxGridKm} min={5} max={60} unit=" km" onChange={(v) => setSettings((s) => ({ ...s, maxGridKm: v }))} />
            <Range label="Max road distance" value={settings.maxRoadKm} min={2} max={40} unit=" km" onChange={(v) => setSettings((s) => ({ ...s, maxRoadKm: v }))} />
          </Section>

          <Section title="MCDM weights (auto-normalised to 100%)">
            {(Object.keys(settings.weights) as (keyof Weights)[]).map((k) => (
              <div key={k} className="space-y-1.5">
                <div className="flex justify-between text-xs"><span>{WEIGHT_LABELS[k]}</span><span className="font-mono text-primary">{normW[k].toFixed(0)}%</span></div>
                <Slider value={[settings.weights[k]]} min={0} max={50} step={1} onValueChange={(v) => setW(k, v[0] ?? 0)} />
              </div>
            ))}
            <Button size="sm" variant="ghost" className="h-7 w-full text-[11px]" onClick={() => setSettings(DEFAULT_SETTINGS)}>Reset to defaults</Button>
          </Section>
        </aside>

        <main className="relative min-w-0 flex-1">
          <ClientOnly fallback={<div className="panel-grid h-full w-full" />}>
            <Suspense fallback={<div className="panel-grid h-full w-full" />}>
              <SiteMap bbox={bbox} parcels={scored} infra={infra} selectedId={selectedId} onSelect={select} layer={layer} showInfra={showInfra} showExcluded={showExcluded} onViewChange={setView} />
            </Suspense>
          </ClientOnly>
          <div className="absolute left-3 top-3 z-[1000] flex flex-col gap-1.5 rounded-md border bg-card/90 p-2 text-[11px] backdrop-blur">
            <div className="flex gap-1">
              {([["suitability", "Suitability"], ["environment", "Environment"], ["hazard", "Hazard risk"]] as [MapLayer, string][]).map(([k, l]) => (
                <button key={k} onClick={() => setLayer(k)} className={cn("rounded px-2 py-0.5", layer === k ? "bg-primary text-primary-foreground" : "hover:bg-secondary")}>{l}</button>
              ))}
            </div>
            <label className="flex items-center justify-between gap-2">Grid & roads <Switch checked={showInfra} onCheckedChange={setShowInfra} /></label>
            <label className="flex items-center justify-between gap-2">Exclusion zones <Switch checked={showExcluded} onCheckedChange={setShowExcluded} /></label>
            <div className="flex items-center gap-2 pt-1 text-muted-foreground">
              <span className="h-0.5 w-4 bg-info" />Tx line
              <span className="h-2 w-2 rotate-45 bg-info" />Substation
              <span className="h-0.5 w-4 border-t border-dashed border-muted-foreground" />Road
            </div>
          </div>
          <div className="absolute bottom-6 left-3 z-[1000] rounded-md border bg-card/90 px-2 py-1.5 font-mono text-[10px] backdrop-blur">
            S(x) = Σ wᵢ·rᵢ(x) · GHI {climate.annualGhi.toFixed(2)} kWh/m²/d · cloud {climate.cloudPct.toFixed(0)}%
          </div>
        </main>

        <aside className="w-[380px] shrink-0 overflow-y-auto border-l bg-card">
          <Tabs value={tab} onValueChange={setTab} className="p-3">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="rank" className="text-[11px]">Top 10</TabsTrigger>
              <TabsTrigger value="intel" className="text-[11px]">Site Intel</TabsTrigger>
              <TabsTrigger value="yield" className="text-[11px]">Yield</TabsTrigger>
              <TabsTrigger value="compare" className="text-[11px]">Compare{compare.length ? ` ${compare.length}` : ""}</TabsTrigger>
              <TabsTrigger value="edge" className="text-[11px]">Edge AI</TabsTrigger>
            </TabsList>
            <TabsContent value="rank" className="mt-3"><RankingPanel top={top} selectedId={selectedId} onSelect={select} total={scored.length} excluded={excludedCount} /></TabsContent>
            <TabsContent value="intel" className="mt-3"><SiteIntelPanel p={selected} settings={settings} onCompare={(id) => setCompare((c) => (c.includes(id) ? c : [...c, id].slice(-3)))} /></TabsContent>
            <TabsContent value="yield" className="mt-3"><YieldPanel p={selected} preset={preset} /></TabsContent>
            <TabsContent value="compare" className="mt-3"><ComparePanel items={compare.map((id) => scored.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p)} onRemove={(id) => setCompare((c) => c.filter((x) => x !== id))} preset={preset} settings={settings} /></TabsContent>
            <TabsContent value="edge" className="mt-3"><EdgePanel top={top} parcelsCount={scored.length} /></TabsContent>
          </Tabs>
        </aside>
      </div>
    </div>
  );
}
