import type {
  BBox,
  Climate,
  Infrastructure,
  LandCoverType,
  Parcel,
  RegionPreset,
  ScoredParcel,
  Season,
  Settings,
  Weights,
} from "./types";

export const DEFAULT_SETTINGS: Settings = {
  season: "annual",
  shield: {
    forest: true,
    water: true,
    urban: true,
    slope: true,
  },
  envShield: true,
  envMinScore: 0.35,
  hazardShield: {
    flood: true,
    cyclone: true,
    landslide: true,
  },
  hazardThreshold: 0.65,
  maxSlope: 12,
  maxGridKm: 25,
  maxRoadKm: 15,
  weights: {
    irradiance: 30,
    slope: 20,
    aspect: 10,
    grid: 18,
    roads: 8,
    env: 10,
    hazard: 4,
  },
};

export const WEIGHT_LABELS: Record<keyof Weights, string> = {
  irradiance: "Solar Irradiance (GHI)",
  slope: "Terrain Flatness / Slope",
  aspect: "Solar Orientation (Aspect)",
  grid: "Grid Substation Proximity",
  roads: "Access Road Logistics",
  env: "Environmental Feasibility",
  hazard: "Natural Hazard Safety",
};

export function normalizeWeights(weights: Weights): Record<keyof Weights, number> {
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  if (sum <= 0) {
    const keys = Object.keys(weights) as (keyof Weights)[];
    const equalVal = 100 / keys.length;
    return keys.reduce((acc, k) => ({ ...acc, [k]: equalVal }), {} as Record<keyof Weights, number>);
  }
  const result = {} as Record<keyof Weights, number>;
  for (const [k, v] of Object.entries(weights) as [keyof Weights, number][]) {
    result[k] = (v / sum) * 100;
  }
  return result;
}

function haversineDistKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function distToPointsKm(lat: number, lng: number, points: [number, number][]): number {
  let minD = Infinity;
  for (const pt of points) {
    const d = haversineDistKm(lat, lng, pt[0], pt[1]);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Generates an analytical spatial grid of land parcels across the target bounding box
 */
export function generateParcels(
  preset: RegionPreset,
  climate: Climate,
  infra: Infrastructure,
  bbox: BBox,
  season: Season
): Parcel[] {
  const parcels: Parcel[] = [];
  const rows = 6;
  const cols = 6;
  const latStep = (bbox.north - bbox.south) / rows;
  const lngStep = (bbox.east - bbox.west) / cols;

  // Seasonal GHI multiplier
  let seasonFactor = 1.0;
  if (season === "summer") seasonFactor = 1.18;
  if (season === "wet") seasonFactor = 0.82;

  const baseGhi = climate.annualGhi * seasonFactor;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pSouth = bbox.south + r * latStep;
      const pNorth = pSouth + latStep;
      const pWest = bbox.west + c * lngStep;
      const pEast = pWest + lngStep;
      const centerLat = (pSouth + pNorth) / 2;
      const centerLng = (pWest + pEast) / 2;

      // Deterministic pseudo-topography based on coordinates
      const normR = r / (rows - 1);
      const normC = c / (cols - 1);
      const elevationBase = 320 + Math.sin(normR * Math.PI * 2) * 140 + Math.cos(normC * Math.PI * 2) * 110;
      const elevationM = Math.round(Math.max(80, elevationBase + ((r * 7 + c * 13) % 29)));

      // Slope variation
      const rawSlope = Math.abs(Math.sin((normR + normC * 1.5) * Math.PI) * 14) + ((r + c * 3) % 5);
      const slopeDeg = Number(Math.min(28, Math.max(0.5, rawSlope)).toFixed(1));

      // Aspect: Facing angle (degrees). In Northern hemisphere, 180° (South) is optimal. In Southern, 0° (North).
      const isNorthern = centerLat >= 0;
      const idealAspect = isNorthern ? 180 : 0;
      const aspectNoise = (((r * 11 + c * 19) % 36) - 18) * 3;
      const aspectDeg = (idealAspect + aspectNoise + 360) % 360;

      // Land cover distribution
      let landCover: LandCoverType = "barren";
      const lcRoll = (r * 17 + c * 31) % 100;
      if (slopeDeg > 18) {
        landCover = "shrubland";
      } else if (lcRoll < 45) {
        landCover = "barren";
      } else if (lcRoll < 75) {
        landCover = "shrubland";
      } else if (lcRoll < 87) {
        landCover = "cropland";
      } else if (lcRoll < 93) {
        landCover = "forest";
      } else if (lcRoll < 97) {
        landCover = "wetland";
      } else {
        landCover = "urban";
      }

      // Distances to electrical infrastructure
      let nearestSubDist = Infinity;
      let nearestSubName = "Regional Substation";
      for (const sub of infra.substations) {
        const d = haversineDistKm(centerLat, centerLng, sub.lat, sub.lng);
        if (d < nearestSubDist) {
          nearestSubDist = d;
          nearestSubName = sub.name;
        }
      }

      let nearestTxDist = Infinity;
      for (const tx of infra.transmissionLines) {
        const d = distToPointsKm(centerLat, centerLng, tx.points);
        if (d < nearestTxDist) nearestTxDist = d;
      }

      const distanceToGridKm = Number(Math.min(nearestSubDist, nearestTxDist * 1.1).toFixed(1));

      // Distances to road network
      let nearestRoadDist = Infinity;
      for (const rd of infra.roads) {
        const d = distToPointsKm(centerLat, centerLng, rd.points);
        if (d < nearestRoadDist) nearestRoadDist = d;
      }
      const distanceToRoadKm = Number(Math.max(0.3, nearestRoadDist).toFixed(1));

      // Environmental feasibility score (0 to 1)
      let envScore = 0.85;
      if (landCover === "forest") envScore = 0.15;
      else if (landCover === "wetland") envScore = 0.05;
      else if (landCover === "urban") envScore = 0.1;
      else if (landCover === "cropland") envScore = 0.45;
      else if (landCover === "shrubland") envScore = 0.78;
      else if (landCover === "barren") envScore = 0.94;
      envScore = Math.max(0.02, Math.min(0.98, envScore - (slopeDeg > 12 ? 0.15 : 0)));

      // Natural Hazard Risk Modeling (0 to 1)
      const floodRisk = landCover === "wetland" ? 0.92 : Math.max(0.04, Math.sin((centerLng + centerLat) * 8) * 0.35 + (elevationM < 180 ? 0.4 : 0.08));
      const cycloneRisk = Math.abs(centerLat) < 30 ? Math.max(0.05, 0.25 + Math.cos(centerLng * 6) * 0.2) : 0.1;
      const landslideRisk = slopeDeg > 15 ? Math.min(0.95, slopeDeg / 22) : 0.05;
      const compositeHazard = Number(Math.min(0.98, Math.max(0.05, (floodRisk * 0.45 + cycloneRisk * 0.25 + landslideRisk * 0.3))).toFixed(2));

      // Micro-climate local GHI
      const localGhi = Number((baseGhi * (1 - (elevationM > 450 ? 0.02 : 0) + (landCover === "barren" ? 0.03 : 0))).toFixed(2));

      // Parcel size (180 to 450 hectares)
      const areaHa = Math.round(180 + ((r * 19 + c * 23) % 270));

      parcels.push({
        id: `site-${r + 1}-${c + 1}`,
        name: `Solar Parcel ${String.fromCharCode(65 + r)}${c + 1} (${preset.name})`,
        center: [centerLat, centerLng],
        bbox: { north: pNorth, south: pSouth, east: pEast, west: pWest },
        areaHa,
        elevationM,
        slopeDeg,
        aspectDeg,
        landCover,
        distanceToGridKm,
        distanceToRoadKm,
        nearestSubstation: nearestSubName,
        environmentalScore: Number(envScore.toFixed(2)),
        hazardRiskScore: compositeHazard,
        hazardBreakdown: {
          flood: Number(Math.min(0.99, Math.max(0.02, floodRisk)).toFixed(2)),
          cyclone: Number(Math.min(0.99, Math.max(0.02, cycloneRisk)).toFixed(2)),
          landslide: Number(Math.min(0.99, Math.max(0.02, landslideRisk)).toFixed(2)),
        },
        localGhi,
      });
    }
  }

  return parcels;
}

/**
 * Executes Multi-Criteria Decision Making (MCDM) evaluation and techno-economic simulation
 */
export function scoreParcels(parcels: Parcel[], settings: Settings): ScoredParcel[] {
  const normW = normalizeWeights(settings.weights);

  return parcels.map((p) => {
    const exclusionReasons: string[] = [];

    // 1. Environmental protection shield checks
    if (settings.shield.forest && p.landCover === "forest") {
      exclusionReasons.push("Protected forest ecosystem canopy");
    }
    if (settings.shield.water && p.landCover === "wetland") {
      exclusionReasons.push("Hydrological water body / fragile wetland zone");
    }
    if (settings.shield.urban && p.landCover === "urban") {
      exclusionReasons.push("Dense urban settlement / zoning exclusion");
    }
    if (settings.shield.slope && p.slopeDeg > 15) {
      exclusionReasons.push(`Extreme terrain slope (${p.slopeDeg}° > 15° limit)`);
    }
    if (settings.envShield && p.environmentalScore < settings.envMinScore) {
      exclusionReasons.push(`Low environmental feasibility (${Math.round(p.environmentalScore * 100)}% < ${Math.round(settings.envMinScore * 100)}%)`);
    }

    // 2. Natural Hazard shield checks
    if (settings.hazardShield.flood && p.hazardBreakdown.flood > settings.hazardThreshold) {
      exclusionReasons.push(`High 100-yr inundation flood risk (${Math.round(p.hazardBreakdown.flood * 100)}%)`);
    }
    if (settings.hazardShield.cyclone && p.hazardBreakdown.cyclone > settings.hazardThreshold) {
      exclusionReasons.push(`High cyclonic extreme wind-gust hazard (${Math.round(p.hazardBreakdown.cyclone * 100)}%)`);
    }
    if (settings.hazardShield.landslide && p.hazardBreakdown.landslide > settings.hazardThreshold) {
      exclusionReasons.push(`High slope instability / landslide vulnerability (${Math.round(p.hazardBreakdown.landslide * 100)}%)`);
    }

    // 3. User threshold constraints
    if (p.slopeDeg > settings.maxSlope) {
      exclusionReasons.push(`Slope exceeds maximum allowable threshold (${p.slopeDeg}° > ${settings.maxSlope}°)`);
    }
    if (p.distanceToGridKm > settings.maxGridKm) {
      exclusionReasons.push(`Grid interconnection distance excessive (${p.distanceToGridKm}km > ${settings.maxGridKm}km)`);
    }
    if (p.distanceToRoadKm > settings.maxRoadKm) {
      exclusionReasons.push(`Heavy haul access road distance excessive (${p.distanceToRoadKm}km > ${settings.maxRoadKm}km)`);
    }

    const excluded = exclusionReasons.length > 0;

    // Subcriteria normalization (0 to 100)
    // Irradiance (GHI 4.0 - 7.5 kWh/m2/d)
    const irrSub = Math.min(100, Math.max(0, ((p.localGhi - 3.8) / 3.6) * 100));

    // Slope (0 deg is best, 15 deg is worst)
    const slopeSub = Math.min(100, Math.max(0, (1 - p.slopeDeg / 15) * 100));

    // Aspect: optimal facing (South 180° in North, North 0° in South)
    const isNorthern = p.center[0] >= 0;
    const optimalAspect = isNorthern ? 180 : 0;
    const aspectDiff = Math.min(Math.abs(p.aspectDeg - optimalAspect), 360 - Math.abs(p.aspectDeg - optimalAspect));
    const aspectSub = Math.min(100, Math.max(20, (1 - aspectDiff / 180) * 100));

    // Grid proximity (0km is 100, maxGridKm is 0)
    const gridSub = Math.min(100, Math.max(0, (1 - p.distanceToGridKm / Math.max(5, settings.maxGridKm)) * 100));

    // Road proximity (0km is 100, maxRoadKm is 0)
    const roadSub = Math.min(100, Math.max(0, (1 - p.distanceToRoadKm / Math.max(3, settings.maxRoadKm)) * 100));

    // Environmental feasibility (0 to 1 -> 0 to 100)
    const envSub = p.environmentalScore * 100;

    // Hazard safety (1 - hazardRiskScore -> 0 to 100)
    const hazardSub = (1 - p.hazardRiskScore) * 100;

    const subscores: Record<keyof Weights, number> = {
      irradiance: Math.round(irrSub),
      slope: Math.round(slopeSub),
      aspect: Math.round(aspectSub),
      grid: Math.round(gridSub),
      roads: Math.round(roadSub),
      env: Math.round(envSub),
      hazard: Math.round(hazardSub),
    };

    // MCDM Composite Weighted Suitability Score
    let score =
      (subscores.irradiance * normW.irradiance +
        subscores.slope * normW.slope +
        subscores.aspect * normW.aspect +
        subscores.grid * normW.grid +
        subscores.roads * normW.roads +
        subscores.env * normW.env +
        subscores.hazard * normW.hazard) /
      100;

    score = Number(Math.min(99.5, Math.max(5, score)).toFixed(1));

    // Techno-economic Modeling
    // Module density: ~1 MW per 1.8 ha (bifacial tracking PV)
    const capacityMw = Math.round(p.areaHa / 1.75);

    // Yield: Annual generation in GWh = MW * GHI * 365 * PR * bifacialBoost
    const pr = 0.81 - (p.slopeDeg > 8 ? 0.03 : 0);
    const annualYieldGWh = Number(((capacityMw * p.localGhi * 365 * pr * 1.05) / 1000).toFixed(1));
    const capacityFactorPct = Number(((annualYieldGWh * 1000) / (capacityMw * 8760) * 100).toFixed(1));

    // Capex: ~$0.84M per MWdc installed
    const capexMillionUsd = Number((capacityMw * 0.84 + p.distanceToGridKm * 0.18 + p.distanceToRoadKm * 0.08).toFixed(2));

    // Carbon offset: ~800 tons CO2 per GWh generated
    const co2OffsetTons = Math.round(annualYieldGWh * 820);

    // LCOE calculation: ($/MWh) = (Annualized Capex + Opex) / Annual Generation
    const wacc = 0.065;
    const lifetime = 25;
    const crf = (wacc * Math.pow(1 + wacc, lifetime)) / (Math.pow(1 + wacc, lifetime) - 1);
    const opexAnnual = capexMillionUsd * 0.018; // 1.8% annual O&M
    const annualizedCostMillion = capexMillionUsd * crf + opexAnnual;
    const lcoeUsdPerMwh = Number(((annualizedCostMillion * 1000000) / (annualYieldGWh * 1000)).toFixed(1));

    const revenueAnnualMillion = (annualYieldGWh * 1000 * 0.065) / 1000;
    const paybackYears = Number((capexMillionUsd / Math.max(0.1, revenueAnnualMillion - opexAnnual)).toFixed(1));
    const irrPct = Number(Math.max(6.5, Math.min(22.0, 18.5 - (lcoeUsdPerMwh - 32) * 0.4)).toFixed(1));

    // Edge AI Engine Inference
    const trackerRecommended = p.slopeDeg < 7.5 && p.localGhi > 5.2;
    const degradationRisk = p.localGhi > 6.4 && p.hazardBreakdown.cyclone > 0.4 ? "High" : p.localGhi > 5.5 ? "Medium" : "Low";
    const optimalTiltDeg = Math.round(Math.abs(p.center[0]) * 0.88);
    const anomalyConfidence = Number((0.89 + ((p.areaHa % 10) / 100)).toFixed(2));

    let reasoning = "Prime utility candidate with high insolation and immediate grid interconnect.";
    if (excluded) {
      reasoning = `Excluded: ${exclusionReasons[0]}`;
    } else if (p.slopeDeg > 6) {
      reasoning = "Favorable irradiance; terraced racking required due to terrain slope.";
    } else if (trackerRecommended) {
      reasoning = "Ideal flat topography: single-axis bifacial tracking offers +22% generation uplift.";
    }

    return {
      ...p,
      score: excluded ? Math.min(38, score * 0.4) : score,
      excluded,
      exclusionReasons,
      subscores,
      capacityMw,
      annualYieldGWh,
      capacityFactorPct,
      co2OffsetTons,
      capexMillionUsd,
      lcoeUsdPerMwh,
      paybackYears,
      irrPct,
      edgeAi: {
        trackerRecommended,
        degradationRisk,
        optimalTiltDeg,
        anomalyConfidence,
        reasoning,
      },
    };
  });
}

/**
 * Returns the top N ranked parcels, prioritizing non-excluded sites
 */
export function topParcels(scored: ScoredParcel[], n = 10): ScoredParcel[] {
  const nonExcluded = scored.filter((p) => !p.excluded).sort((a, b) => b.score - a.score);
  if (nonExcluded.length >= n) return nonExcluded.slice(0, n);

  const excluded = scored.filter((p) => p.excluded).sort((a, b) => b.score - a.score);
  return [...nonExcluded, ...excluded].slice(0, n);
}
