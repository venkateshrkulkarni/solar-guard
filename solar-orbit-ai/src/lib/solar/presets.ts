import type { Climate, RegionPreset } from "./types";

export const PRESETS: RegionPreset[] = [
  {
    id: "mojave",
    name: "Mojave Desert",
    country: "USA",
    center: [35.011, -115.473],
    typicalTariffUsdPerKwh: 0.11,
    description: "Vast arid plateau with intense direct normal irradiance (DNI) and direct interconnects to CAISO grid.",
    climate: {
      source: "Preset: Solar Resource Atlas",
      annualGhi: 6.25,
      cloudPct: 12,
      tempC: 24.5,
      dni: 7.8,
      dhi: 1.1,
      monthlyGhi: [3.8, 4.9, 6.2, 7.3, 8.1, 8.6, 8.3, 7.6, 6.5, 5.1, 4.0, 3.4],
    },
  },
  {
    id: "atacama",
    name: "Atacama Desert",
    country: "Chile",
    center: [-23.863, -69.132],
    typicalTariffUsdPerKwh: 0.08,
    description: "Highest solar irradiance on Earth with near-zero cloud cover, high elevation and copper mining power demand.",
    climate: {
      source: "Preset: Solar Resource Atlas",
      annualGhi: 7.42,
      cloudPct: 4,
      tempC: 17.2,
      dni: 9.1,
      dhi: 0.9,
      monthlyGhi: [8.5, 7.8, 7.1, 6.2, 5.3, 4.8, 5.1, 6.0, 7.2, 8.1, 8.6, 8.9],
    },
  },
  {
    id: "benban",
    name: "Benban Solar Complex",
    country: "Egypt",
    center: [24.453, 32.739],
    typicalTariffUsdPerKwh: 0.07,
    description: "Sahara desert mega-site near the Nile Valley with high insolation and dedicated 500kV substations.",
    climate: {
      source: "Preset: Solar Resource Atlas",
      annualGhi: 6.68,
      cloudPct: 8,
      tempC: 29.1,
      dni: 8.2,
      dhi: 1.2,
      monthlyGhi: [4.8, 5.9, 7.0, 7.9, 8.4, 8.7, 8.5, 8.1, 7.2, 6.1, 5.0, 4.5],
    },
  },
  {
    id: "alentejo",
    name: "Alentejo Basin",
    country: "Portugal",
    center: [38.015, -7.875],
    typicalTariffUsdPerKwh: 0.13,
    description: "Southern Iberian sun corridor with high European yield, moderate slopes and strict environmental corridors.",
    climate: {
      source: "Preset: Solar Resource Atlas",
      annualGhi: 5.15,
      cloudPct: 22,
      tempC: 18.4,
      dni: 5.9,
      dhi: 1.4,
      monthlyGhi: [2.7, 3.6, 5.0, 6.2, 7.2, 8.0, 8.3, 7.4, 5.7, 4.1, 2.9, 2.4],
    },
  },
  {
    id: "bhadla",
    name: "Bhadla Mega Solar Park",
    country: "India",
    center: [27.539, 71.917],
    typicalTariffUsdPerKwh: 0.05,
    description: "Vast semi-arid Thar desert expanse hosting one of the world's largest operating multi-GW solar clusters.",
    climate: {
      source: "Preset: Solar Resource Atlas",
      annualGhi: 6.12,
      cloudPct: 15,
      tempC: 28.6,
      dni: 6.9,
      dhi: 1.5,
      monthlyGhi: [4.2, 5.2, 6.4, 7.4, 7.8, 7.5, 6.0, 5.6, 6.2, 6.1, 4.9, 4.0],
    },
  },
  {
    id: "pavagada",
    name: "Pavagada Solar Park",
    country: "India",
    center: [14.095, 77.275],
    typicalTariffUsdPerKwh: 0.06,
    description: "Drought-prone high plateau with minimal agriculture conflict and multi-bus 400kV PowerGrid evacuation.",
    climate: {
      source: "Preset: Solar Resource Atlas",
      annualGhi: 5.85,
      cloudPct: 24,
      tempC: 27.2,
      dni: 6.1,
      dhi: 1.6,
      monthlyGhi: [5.2, 6.1, 6.9, 7.0, 6.3, 5.1, 4.7, 4.8, 5.2, 5.3, 5.0, 4.8],
    },
  },
  {
    id: "pilbara",
    name: "Pilbara Sun Corridor",
    country: "Australia",
    center: [-21.155, 118.825],
    typicalTariffUsdPerKwh: 0.09,
    description: "Massive scale renewable hydrogen and green steel corridor with extreme insolation and rugged terrain.",
    climate: {
      source: "Preset: Solar Resource Atlas",
      annualGhi: 6.75,
      cloudPct: 10,
      tempC: 27.8,
      dni: 8.0,
      dhi: 1.2,
      monthlyGhi: [7.8, 7.1, 6.7, 6.0, 5.2, 4.7, 5.0, 5.9, 7.0, 8.0, 8.4, 8.2],
    },
  },
];

/**
 * Creates a generic preset for arbitrary coordinates or geocoded queries.
 */
export function genericPreset(name: string, lat: number, lng: number): RegionPreset {
  // Approximate GHI based on latitude (higher near tropics 15-30 deg, lower near poles)
  const absLat = Math.abs(lat);
  const tropicalFactor = Math.max(0.3, Math.cos((absLat * Math.PI) / 180));
  const estimatedGhi = Number((3.5 + tropicalFactor * 3.4).toFixed(2));
  const estimatedCloud = Math.min(65, Math.max(5, Math.round(absLat * 0.9 + 10)));
  const baseTemp = Number((32 - absLat * 0.45).toFixed(1));

  // Synthesize a realistic 12-month GHI distribution
  const isSouthern = lat < 0;
  const monthlyGhi = Array.from({ length: 12 }, (_, monthIdx) => {
    const angle = ((monthIdx + (isSouthern ? 6 : 0)) / 12) * Math.PI * 2;
    const variation = Math.sin(angle - Math.PI / 2) * 1.8;
    return Number(Math.max(1.8, Math.min(8.8, estimatedGhi + variation)).toFixed(2));
  });

  const climate: Climate = {
    source: "Estimated generic climate",
    annualGhi: estimatedGhi,
    cloudPct: estimatedCloud,
    tempC: baseTemp,
    monthlyGhi,
  };

  return {
    id: "custom",
    name,
    country: `${lat >= 0 ? lat.toFixed(2) + "°N" : Math.abs(lat).toFixed(2) + "°S"}, ${lng >= 0 ? lng.toFixed(2) + "°E" : Math.abs(lng).toFixed(2) + "°W"}`,
    center: [lat, lng],
    climate,
    typicalTariffUsdPerKwh: 0.08,
  };
}
