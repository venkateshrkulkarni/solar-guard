import type { BBox, Climate, Infrastructure, RegionPreset, Road, Substation, TransmissionLine } from "./types";

/**
 * Returns a standard bounding box around a preset center (roughly 45km x 50km extent)
 */
export function presetBBox(preset: RegionPreset): BBox {
  const [lat, lng] = preset.center;
  const latDelta = 0.22;
  const lngDelta = 0.28;
  return {
    north: lat + latDelta,
    south: lat - latDelta,
    east: lng + lngDelta,
    west: lng - lngDelta,
  };
}

/**
 * Simple pseudo-random number generator with seed
 */
function createPrng(seedStr: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * Synthesizes realistic electrical grid infrastructure and road networks across a bounding box
 */
export function syntheticInfrastructure(bbox: BBox, seed: string): Infrastructure {
  const rand = createPrng(seed || "solar-grid-default");
  const latSpan = bbox.north - bbox.south;
  const lngSpan = bbox.east - bbox.west;

  // 1. Substations (2 to 4 major regional nodes)
  const substations: Substation[] = [];
  const subCount = 2 + Math.floor(rand() * 3);
  const voltages = [400, 220, 132];

  for (let i = 0; i < subCount; i++) {
    const lat = bbox.south + (0.2 + 0.6 * rand()) * latSpan;
    const lng = bbox.west + (0.2 + 0.6 * rand()) * lngSpan;
    const voltageKv = voltages[i % voltages.length] ?? 220;
    substations.push({
      id: `sub-${i + 1}`,
      name: `${voltageKv}kV Regional Grid Substation ${String.fromCharCode(65 + i)}`,
      lat,
      lng,
      voltageKv,
      capacityMva: voltageKv === 400 ? 1000 : voltageKv === 220 ? 500 : 250,
    });
  }

  // 2. High-Voltage Transmission Lines (interconnecting substations and traversing bbox)
  const transmissionLines: TransmissionLine[] = [];
  
  // Line 1: Crossing diagonally
  transmissionLines.push({
    id: "tx-line-1",
    name: "400kV Inter-State Bulk Corridor",
    voltageKv: 400,
    points: [
      [bbox.south + 0.1 * latSpan, bbox.west + 0.1 * lngSpan],
      [substations[0]?.lat ?? bbox.south + 0.4 * latSpan, substations[0]?.lng ?? bbox.west + 0.4 * lngSpan],
      [substations[1]?.lat ?? bbox.south + 0.6 * latSpan, substations[1]?.lng ?? bbox.west + 0.7 * lngSpan],
      [bbox.north - 0.1 * latSpan, bbox.east - 0.1 * lngSpan],
    ],
  });

  // Line 2: Secondary regional feeder
  transmissionLines.push({
    id: "tx-line-2",
    name: "220kV Regional Evacuation Feeder",
    voltageKv: 220,
    points: [
      [bbox.north - 0.15 * latSpan, bbox.west + 0.15 * lngSpan],
      [substations[0]?.lat ?? bbox.south + 0.5 * latSpan, substations[0]?.lng ?? bbox.west + 0.5 * lngSpan],
      [bbox.south + 0.2 * latSpan, bbox.east - 0.2 * lngSpan],
    ],
  });

  // 3. Roads (Logistics backbone and access corridors)
  const roads: Road[] = [];

  // Main highway
  roads.push({
    id: "road-hwy-1",
    name: "National Logistic Highway",
    type: "highway",
    points: [
      [bbox.south + 0.05 * latSpan, bbox.west + 0.45 * lngSpan],
      [bbox.south + 0.5 * latSpan, bbox.west + 0.52 * lngSpan],
      [bbox.north - 0.05 * latSpan, bbox.west + 0.48 * lngSpan],
    ],
  });

  // Primary connector
  roads.push({
    id: "road-prim-1",
    name: "Regional Industrial Arterial Road",
    type: "primary",
    points: [
      [bbox.south + 0.45 * latSpan, bbox.west + 0.05 * lngSpan],
      [bbox.south + 0.5 * latSpan, bbox.west + 0.5 * lngSpan],
      [bbox.south + 0.55 * latSpan, bbox.east - 0.05 * lngSpan],
    ],
  });

  // Secondary service road
  roads.push({
    id: "road-sec-1",
    name: "Rural Utility Access Road",
    type: "secondary",
    points: [
      [bbox.south + 0.75 * latSpan, bbox.west + 0.2 * lngSpan],
      [bbox.south + 0.65 * latSpan, bbox.west + 0.6 * lngSpan],
      [bbox.north - 0.2 * latSpan, bbox.east - 0.15 * lngSpan],
    ],
  });

  return {
    source: "Synthetic grid model (GIS synthetic)",
    substations,
    transmissionLines,
    roads,
  };
}

/**
 * Fetches real climatological solar resource data from the NASA POWER API
 */
export async function fetchNasaPower(lat: number, lon: number, fallbackPreset: RegionPreset): Promise<Climate> {
  const url = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN,CLRSKY_SFC_SW_DWN,T2M&community=RE&longitude=${lon.toFixed(4)}&latitude=${lat.toFixed(4)}&format=JSON`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!res.ok) throw new Error(`NASA POWER status: ${res.status}`);

    const data = await res.json();
    const allSky = data?.properties?.parameter?.ALLSKY_SFC_SW_DWN;
    const clrSky = data?.properties?.parameter?.CLRSKY_SFC_SW_DWN;
    const tempObj = data?.properties?.parameter?.T2M;

    if (!allSky) throw new Error("Missing solar irradiance parameter");

    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const monthlyGhi = months.map((m) => Number((allSky[m] ?? 5.5).toFixed(2)));
    const annualGhi = Number((allSky.ANN ?? monthlyGhi.reduce((a, b) => a + b, 0) / 12).toFixed(2));
    const annualClr = clrSky?.ANN ?? annualGhi * 1.25;
    const cloudPct = Math.min(80, Math.max(5, Math.round((1 - annualGhi / annualClr) * 100)));
    const tempC = Number((tempObj?.ANN ?? 25.0).toFixed(1));

    return {
      source: "NASA POWER satellite live API",
      annualGhi,
      cloudPct,
      tempC,
      monthlyGhi,
      dni: Number((annualGhi * 1.2).toFixed(2)),
      dhi: Number((annualGhi * 0.25).toFixed(2)),
    };
  } catch {
    clearTimeout(timeoutId);
    // Return the cached preset data
    return {
      ...fallbackPreset.climate,
      source: "Cached preset (offline/fallback)",
    };
  }
}

/**
 * Queries OpenStreetMap Overpass API for real electrical infrastructure and road networks
 */
export async function fetchOverpass(bbox: BBox): Promise<Infrastructure | null> {
  const ql = `[out:json][timeout:10];
(
  node["power"="substation"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["power"="line"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["highway"~"motorway|trunk|primary|secondary"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
);
out body;
>;
out skel qt;`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: ql,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) return null;
    const data = await res.json();
    if (!data.elements || data.elements.length === 0) return null;

    const nodesMap = new Map<number, [number, number]>();
    const substations: Substation[] = [];
    const transmissionLines: TransmissionLine[] = [];
    const roads: Road[] = [];

    // First collect nodes
    for (const el of data.elements) {
      if (el.type === "node" && typeof el.lat === "number" && typeof el.lon === "number") {
        nodesMap.set(el.id, [el.lat, el.lon]);
        if (el.tags?.power === "substation") {
          const v = parseInt(el.tags?.voltage || "220", 10) || 220;
          substations.push({
            id: `osm-sub-${el.id}`,
            name: el.tags?.name || `${v}kV Substation (${el.id})`,
            lat: el.lat,
            lng: el.lon,
            voltageKv: v,
            capacityMva: v >= 400 ? 800 : 350,
          });
        }
      }
    }

    // Then process ways
    for (const el of data.elements) {
      if (el.type === "way" && Array.isArray(el.nodes)) {
        const points = el.nodes
          .map((nid: number) => nodesMap.get(nid))
          .filter((p): p is [number, number] => p !== undefined);

        if (points.length < 2) continue;

        if (el.tags?.power === "line") {
          const v = parseInt(el.tags?.voltage || "220", 10) || 220;
          transmissionLines.push({
            id: `osm-tx-${el.id}`,
            name: el.tags?.name || `${v}kV Transmission Line`,
            voltageKv: v,
            points,
          });
        } else if (el.tags?.highway) {
          roads.push({
            id: `osm-road-${el.id}`,
            name: el.tags?.name || "Access Highway",
            type: el.tags.highway === "motorway" || el.tags.highway === "trunk" ? "highway" : "primary",
            points,
          });
        }
      }
    }

    // Ensure we have at least 1 substation and line, otherwise fallback to synthetic
    if (substations.length === 0 && transmissionLines.length === 0) return null;

    return {
      source: "OpenStreetMap Live Overpass API",
      substations,
      transmissionLines,
      roads,
    };
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

/**
 * Geocodes location query using OpenStreetMap Nominatim
 */
export async function geocode(query: string): Promise<{ name: string; lat: number; lng: number } | null> {
  const clean = query.trim().toLowerCase();
  
  // Quick local match against well-known solar locations
  const knownPlaces: Record<string, { name: string; lat: number; lng: number }> = {
    bhadla: { name: "Bhadla, Rajasthan, India", lat: 27.539, lng: 71.917 },
    pavagada: { name: "Pavagada, Karnataka, India", lat: 14.095, lng: 77.275 },
    mojave: { name: "Mojave Desert, California, USA", lat: 35.011, lng: -115.473 },
    atacama: { name: "Atacama Desert, Chile", lat: -23.863, lng: -69.132 },
    benban: { name: "Benban, Aswan, Egypt", lat: 24.453, lng: 32.739 },
    alentejo: { name: "Alentejo, Portugal", lat: 38.015, lng: -7.875 },
    pilbara: { name: "Pilbara, Western Australia", lat: -21.155, lng: 118.825 },
    dubai: { name: "Mohammed bin Rashid Al Maktoum Solar Park, Dubai", lat: 24.75, lng: 55.36 },
  };

  for (const [key, place] of Object.entries(knownPlaces)) {
    if (clean.includes(key)) return place;
  }

  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "SolarOrbit-AI/1.0" },
    });
    clearTimeout(timeoutId);

    if (!res.ok) return null;
    const results = await res.json();
    if (!results || results.length === 0) return null;

    const first = results[0];
    return {
      name: first.display_name.split(",").slice(0, 3).join(","),
      lat: parseFloat(first.lat),
      lng: parseFloat(first.lon),
    };
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}
