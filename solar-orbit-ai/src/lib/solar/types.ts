export type Season = "annual" | "summer" | "wet";

export interface BBox {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface Climate {
  source: string;
  annualGhi: number; // kWh/m²/day
  cloudPct: number; // 0-100%
  tempC: number;
  monthlyGhi: number[]; // 12 months in kWh/m²/day
  dni?: number;
  dhi?: number;
}

export interface Substation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  voltageKv: number;
  capacityMva: number;
}

export interface TransmissionLine {
  id: string;
  name: string;
  voltageKv: number;
  points: [number, number][]; // [lat, lng][]
}

export interface Road {
  id: string;
  name: string;
  type: "highway" | "primary" | "secondary" | "track";
  points: [number, number][]; // [lat, lng][]
}

export interface Infrastructure {
  source: string;
  substations: Substation[];
  transmissionLines: TransmissionLine[];
  roads: Road[];
}

export interface RegionPreset {
  id: string;
  name: string;
  country?: string;
  center: [number, number]; // [lat, lng]
  climate: Climate;
  description?: string;
  typicalTariffUsdPerKwh?: number;
}

export interface Weights {
  irradiance: number;
  slope: number;
  aspect: number;
  grid: number;
  roads: number;
  env: number;
  hazard: number;
}

export interface Settings {
  season: Season;
  shield: {
    forest: boolean;
    water: boolean;
    urban: boolean;
    slope: boolean;
  };
  envShield: boolean;
  envMinScore: number; // 0 - 1
  hazardShield: {
    flood: boolean;
    cyclone: boolean;
    landslide: boolean;
  };
  hazardThreshold: number; // 0 - 1
  maxSlope: number; // degrees
  maxGridKm: number; // km
  maxRoadKm: number; // km
  weights: Weights;
}

export type LandCoverType = "barren" | "shrubland" | "cropland" | "forest" | "wetland" | "urban";

export interface Parcel {
  id: string;
  name: string;
  center: [number, number]; // [lat, lng]
  bbox: BBox;
  areaHa: number;
  elevationM: number;
  slopeDeg: number;
  aspectDeg: number;
  landCover: LandCoverType;
  distanceToGridKm: number;
  distanceToRoadKm: number;
  nearestSubstation: string;
  environmentalScore: number; // 0 - 1 (higher = better/more feasible)
  hazardRiskScore: number; // 0 - 1 (higher = more dangerous)
  hazardBreakdown: {
    flood: number;
    cyclone: number;
    landslide: number;
  };
  localGhi: number;
}

export interface ScoredParcel extends Parcel {
  score: number; // 0 - 100
  excluded: boolean;
  exclusionReasons: string[];
  subscores: Record<keyof Weights, number>; // 0 - 100
  capacityMw: number;
  annualYieldGWh: number;
  capacityFactorPct: number;
  co2OffsetTons: number;
  capexMillionUsd: number;
  lcoeUsdPerMwh: number;
  paybackYears: number;
  irrPct: number;
  edgeAi: {
    trackerRecommended: boolean;
    degradationRisk: "Low" | "Medium" | "High";
    optimalTiltDeg: number;
    anomalyConfidence: number;
    reasoning: string;
  };
}
