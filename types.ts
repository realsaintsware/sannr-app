
export interface ScanResult {
  // App Tracking Fields
  id: string | number;
  date: string; // The date the record was created
  image_date: string; // The date the photo was actually taken
  img: string;
  label: string;
  score: number; // Internal compatibility (maps to overall_rating)

  // Saintsware API Fields
  overall_rating: number;
  physique_rating: number;
  facial_structure_rating: number;
  facial_shape: string;
  presence_vibe_rating: number;
  positive_feedback: string[];
  negative_feedback: string[];
  suggestions: string[];
  resources: string[];
  evaluator_summary: string;
  image_summary: string;
  comparative_insights: {
    overall_percentile: number;
    facial_structure_percentile: number;
    physique_percentile: number;
    presence_percentile: number;
    summary: string;
  };
  comparativeOverall?: number;

  // Face analysis ratios from native FaceAnalyzer
  symmetryPercent?: number;
  mouthToFaceWidthPercent?: number;
  eyeSpacingRatio?: number;
  faceRatio?: number;
  noseToFaceRatio?: number;

  // Golden ratio analysis from native FaceAnalyzer
  goldenScore?: number;
  goldenBreakdown?: {
    mouthScore: number;
    eyeScore: number;
    noseScore: number;
    faceHWScore: number;
    total10: number;
  };

  // UI Convenience (Legacy compatibility)
  attributes: {
    face?: string;
    body?: string;
    vibe?: string;
    shape?: string;
    symmetry?: string;
    midlineAlign?: string;
    eyeBalance?: string;
    jawSymmetry?: string;
  };
}

export interface ComparisonResult {
  wrinkles: string;
  complexion: string;
  coloring: string;
  facialFat: string;
  bodyComposition: string;
  musculature: string;
  posture: string;
  styleImpact: string;
  summary: string;
}

export interface UserState {
  credits: number;
  avgScore: number;
  streak: number;
  history: ScanResult[];
  plan?: string;
  swToken?: string;
  deviceId?: string;
  gender?: string;
}

export interface FaceAnalysisData {
  faceDetected: boolean;
  imageWidth: number;
  imageHeight: number;
  landmarks: { x: number; y: number }[];
  symmetryPercent: number;
  mouthToFaceWidthPercent: number;
  faceRatio?: number;
  mouthToNoseRatio?: number;
  eyeSpacingRatio?: number;
  noseToFaceRatio?: number;
  faceQualityScore?: number;
  faceQualityFlags: string[];
  goldenScore?: number;
  goldenBreakdown?: {
    mouthScore: number;
    eyeScore: number;
    noseScore: number;
    faceHWScore: number;
    total10: number;
  };
}

export type AppTab = 'dashboard' | 'logs' | 'tips' | 'profile' | 'scan' | 'result' | 'comparison';

// Global declarations for Native Android Bridge
declare global {
  interface Window {
    Android?: {
      postMessage: (message: string) => void;
    };
    receiveFromNative?: (payload: any) => void;
  }
}