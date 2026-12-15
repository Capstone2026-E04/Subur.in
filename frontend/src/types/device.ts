import type { MoistureType } from "@/hooks/useSensorRealtime";

export type DeviceStatus = "ACTIVE" | "INACTIVE";

export interface RegisteredDevice {
  id: string;
  deviceCode: string;
  label: string;
  status: DeviceStatus;
  lastSeenAt: string | null;
  createdAt: string;
  sensorInterval?: number;
  plant?: {
    id: string;
    name: string;
  } | null;
}

export interface DiscoveredDevice {
  deviceCode: string;
  ph: number | null;
  moisture: number | null;
  timestamp: string;
  sensorStatus?: "ok" | "sensor_invalid";
  sensorIssue?: string | null;
}

export interface PlantOption {
  id: string;
  name: string;
}

export interface Plant {
  id: string;
  name: string;
  scientificName: string | null;
  description: string | null;
  minPh: number;
  maxPh: number;
  phTarget: number;
  vwcTrigger: number | null;
  vwcTarget: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClaimDevicePayload {
  deviceCode: string;
  label: string;
  plantId: string;
  sensorInterval?: number;
}

export interface UpdateDevicePayload {
  label?: string;
  plantId?: string;
  status?: DeviceStatus;
  sensorInterval?: number;
}

export interface SensorHistoryItem {
  id: number;
  timestamp: string;
  deviceId: string;
  ph: number;
  moisture: number;
  moistureType: MoistureType;
}

export interface SensorTrendPoint {
  timestamp: string;
  ph: number;
  moisture: number;
  moistureType: MoistureType;
}

export type WaterAction = "STOP" | "NONE" | "IRRIGATE";
export type PhAction = "NONE" | "LIME" | "SULFUR";
export type PhCorrectionStatus = "NONE" | "READY" | "DEFERRED";

export interface PhCorrection {
  status: PhCorrectionStatus;
  reasons: string[];
}

export interface DeviceRecommendation {
  phValue: number;
  moistureValue: number;
  fuzzyIndex: number;
  categoryCode: string;
  actionText: string;
  waterAction: WaterAction;
  phAction: PhAction;
  phCorrection: PhCorrection;
  waterVolumeLiter: number;
  limeDosageGram: number;
  sulfurDosageGram: number;
  reduceWatering: boolean;
  decisionSource?: "fuzzy" | "safety_override";
  overrideReason?: string | null;
  timestamp?: string;
  confirmedAt?: string | null;
}

export interface RecommendationLogItem {
  isDev?: boolean;
  id: string;
  deviceId: string;
  phValue: number;
  moistureValue: number;
  fuzzyIndex: number;
  categoryCode: string;
  actionText: string;
  waterVolumeLiter: number;
  limeDosageGram: number;
  sulfurDosageGram: number;
  reduceWatering: boolean;
  confirmedAt?: string | null;
  createdAt: string;
  device?: {
    id: string;
    label: string;
    plant?: {
      name: string;
      scientificName?: string;
    } | null;
  } | null;
}

export interface NotificationItem {
  id: string;
  deviceId: string;
  title: string;
  message: string;
  type: "warning" | "success" | "info";
  isRead: boolean;
  telegramStatus?: "skipped" | "sent" | "failed";
  telegramError?: string | null;
  createdAt: string;
  device?: {
    label: string;
  } | null;
}
