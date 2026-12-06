export type NavTab = 'dashboard' | 'ml_results' | 'settings';

export type ScanStage =
  | 'IDLE'
  | 'INIT_START_SCAN'
  | 'LOCK_ZERO_READY'
  | 'CAPTURE_FRAME'
  | 'ROTATING_STEPPER'
  | 'SETTLING_PAUSE'
  | 'PROCESSING_3DGS_ML'
  | 'COMPLETED';

export interface FruitCounts {
  hijau: number;
  hijauKemerahan: number;
  merah: number;
}

export interface LeafDistribution {
  hijau: number;
  hijauKekuningan: number;
  kuning: number;
  coklat: number;
}

export interface PotData {
  id: string;
  name: string;
  hst: number;
  fruitingStatus: string;
  isFruiting: boolean;
  scanned: boolean;
  lastScanned: string;
  confidence: number;
  inferenceMs: number;
  heightCm: number;
  raw2dDetections: number;
  counts: FruitCounts;
  leafDist: LeafDistribution;
  angleDetections: number[];
  meanHsv: { h: number; s: number; v: number };
}

export interface CapturedFrameItem {
  shotIndex: number;
  potId: string;
  angle: number;
  image: string | null;
  timestamp: string;
  detectedFruitsInView: number;
  occlusionPct: number;
  dominantHue: number;
}

export interface ProtocolPacket {
  id: string;
  direction: 'TX' | 'RX' | 'AI';
  timestamp: string;
  payload: string;
  note: string;
}

export interface ScanNotification {
  id: number;
  pot: string;
  title: string;
  detail: string;
  time: string;
  dotColor: string;
  unread: boolean;
}

export interface ScanPreset {
  id: string;
  label: string;
  totalShots: number;
  angleStep: number;
  stepsPerShot: number;
}
