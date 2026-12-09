export type ModuleId =
  | 'overview'
  | 'safety'
  | 'cracks'
  | 'planning'
  | 'costing'
  | 'reports';

export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type CrackSeverity = 'None' | 'Minor' | 'Moderate' | 'Severe' | 'Critical';
export type ReportRiskRating = 'Low' | 'Moderate' | 'Elevated' | 'Critical';

export interface SafetyFinding {
  id: string;
  label: string;
  category: 'missing_helmet' | 'missing_vest' | 'ppe_compliant' | 'site_hazard';
  severity: RiskLevel;
  description: string;
  /** Normalized [ymin, xmin, ymax, xmax] in 0..1000 image coordinate space */
  box_2d: [number, number, number, number];
}

export interface SafetyInspectionRecord {
  id: string;
  ownerId: string;
  siteName: string;
  siteZone: string;
  imageName: string;
  previewUrl?: string;
  workersDetected: number;
  helmetsMissing: number;
  vestsMissing: number;
  complianceRate: number;
  riskLevel: RiskLevel;
  findings: SafetyFinding[];
  summary: string;
  createdAtIso: string;
}

export interface CrackDetectionBox {
  id: string;
  crackType: string;
  severity: 'Minor' | 'Moderate' | 'Severe' | 'Critical';
  estimatedWidthMm: number;
  estimatedLengthCm: number;
  orientation: string;
  /** Normalized [ymin, xmin, ymax, xmax] in 0..1000 image coordinate space */
  box_2d: [number, number, number, number];
  description: string;
}

export interface CrackAnalysisRecord {
  id: string;
  ownerId: string;
  structureName: string;
  elementType: string;
  imageName: string;
  previewUrl?: string;
  cracksDetected: number;
  maxSeverity: CrackSeverity;
  estimatedMaxWidthMm: number;
  cracks: CrackDetectionBox[];
  structuralRecommendation: string;
  createdAtIso: string;
}

export interface SchedulePhase {
  id: string;
  phaseName: string;
  category: string;
  startWeek: number;
  durationWeeks: number;
  dependencies: string;
  milestone: string;
  crewSize: number;
  deliverables: string[];
}

export interface ProjectScheduleRecord {
  id: string;
  ownerId: string;
  projectTitle: string;
  projectType: string;
  areaSqFt: number;
  floors: number;
  startDate: string;
  totalDurationWeeks: number;
  phases: SchedulePhase[];
  criticalPathNote: string;
  createdAtIso: string;
}

export interface MaterialCostItem {
  id: string;
  name: string;
  category: 'Concrete & Masonry' | 'Structural Steel' | 'Formwork & Timber' | 'MEP & Finishes' | 'Labor & Equipment';
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface CostEstimateRecord {
  id: string;
  ownerId: string;
  estimateTitle: string;
  projectType: string;
  currency: string;
  contingencyPct: number;
  overheadPct: number;
  totalMaterialCost: number;
  totalEstimatedCost: number;
  items: MaterialCostItem[];
  createdAtIso: string;
}

export interface AiReportRecord {
  id: string;
  ownerId: string;
  reportTitle: string;
  projectName: string;
  inspectorName: string;
  overallRiskRating: ReportRiskRating;
  executiveSummary: string;
  safetyOverview: string;
  structuralOverview: string;
  scheduleCostOverview: string;
  recommendations: string[];
  createdAtIso: string;
}
