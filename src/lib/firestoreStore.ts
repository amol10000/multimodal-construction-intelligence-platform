import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db } from './firebase';
import type {
  AiReportRecord,
  CostEstimateRecord,
  CrackAnalysisRecord,
  ProjectScheduleRecord,
  SafetyInspectionRecord,
} from '../types/platform';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = 'users';
  const ref = doc(db, path, user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Site Engineer').slice(0, 120),
        email: (user.email || '').slice(0, 160),
        role: 'engineer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName: (user.displayName || snap.data().displayName || 'Site Engineer').slice(0, 120),
          email: (user.email || snap.data().email || '').slice(0, 160),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${user.uid}`);
  }
}

export async function loadAllUserRecords(uid: string): Promise<{
  safetyInspections: SafetyInspectionRecord[];
  crackAnalyses: CrackAnalysisRecord[];
  projectSchedules: ProjectScheduleRecord[];
  costEstimates: CostEstimateRecord[];
  aiReports: AiReportRecord[];
}> {
  const [safetySnap, crackSnap, scheduleSnap, costSnap, reportSnap] = await Promise.all([
    fetchCollection('safetyInspections', uid),
    fetchCollection('crackAnalyses', uid),
    fetchCollection('projectSchedules', uid),
    fetchCollection('costEstimates', uid),
    fetchCollection('aiReports', uid),
  ]);

  const sortByDateDesc = <T extends { createdAtIso: string }>(arr: T[]): T[] =>
    arr.sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

  return {
    safetyInspections: sortByDateDesc(
      safetySnap.map((d) => ({
        id: d.id,
        ownerId: String(d.ownerId),
        siteName: String(d.siteName),
        siteZone: String(d.siteZone),
        imageName: String(d.imageName),
        workersDetected: Number(d.workersDetected) || 0,
        helmetsMissing: Number(d.helmetsMissing) || 0,
        vestsMissing: Number(d.vestsMissing) || 0,
        complianceRate: Number(d.complianceRate) || 0,
        riskLevel: d.riskLevel as SafetyInspectionRecord['riskLevel'],
        findings: Array.isArray(d.findings) ? d.findings : [],
        summary: String(d.summary || ''),
        createdAtIso: toIsoString(d.createdAt),
      })),
    ),
    crackAnalyses: sortByDateDesc(
      crackSnap.map((d) => ({
        id: d.id,
        ownerId: String(d.ownerId),
        structureName: String(d.structureName),
        elementType: String(d.elementType),
        imageName: String(d.imageName),
        cracksDetected: Number(d.cracksDetected) || 0,
        maxSeverity: d.maxSeverity as CrackAnalysisRecord['maxSeverity'],
        estimatedMaxWidthMm: Number(d.estimatedMaxWidthMm) || 0,
        cracks: Array.isArray(d.cracks) ? d.cracks : [],
        structuralRecommendation: String(d.structuralRecommendation || ''),
        createdAtIso: toIsoString(d.createdAt),
      })),
    ),
    projectSchedules: sortByDateDesc(
      scheduleSnap.map((d) => ({
        id: d.id,
        ownerId: String(d.ownerId),
        projectTitle: String(d.projectTitle),
        projectType: String(d.projectType),
        areaSqFt: Number(d.areaSqFt) || 0,
        floors: Number(d.floors) || 1,
        startDate: String(d.startDate || ''),
        totalDurationWeeks: Number(d.totalDurationWeeks) || 1,
        phases: Array.isArray(d.phases) ? d.phases : [],
        criticalPathNote: String(d.criticalPathNote || ''),
        createdAtIso: toIsoString(d.createdAt),
      })),
    ),
    costEstimates: sortByDateDesc(
      costSnap.map((d) => ({
        id: d.id,
        ownerId: String(d.ownerId),
        estimateTitle: String(d.estimateTitle),
        projectType: String(d.projectType),
        currency: String(d.currency || 'USD'),
        contingencyPct: Number(d.contingencyPct) || 0,
        overheadPct: Number(d.overheadPct) || 0,
        totalMaterialCost: Number(d.totalMaterialCost) || 0,
        totalEstimatedCost: Number(d.totalEstimatedCost) || 0,
        items: Array.isArray(d.items) ? d.items : [],
        createdAtIso: toIsoString(d.createdAt),
      })),
    ),
    aiReports: sortByDateDesc(
      reportSnap.map((d) => ({
        id: d.id,
        ownerId: String(d.ownerId),
        reportTitle: String(d.reportTitle),
        projectName: String(d.projectName),
        inspectorName: String(d.inspectorName),
        overallRiskRating: d.overallRiskRating as AiReportRecord['overallRiskRating'],
        executiveSummary: String(d.executiveSummary || ''),
        safetyOverview: String(d.safetyOverview || ''),
        structuralOverview: String(d.structuralOverview || ''),
        scheduleCostOverview: String(d.scheduleCostOverview || ''),
        recommendations: Array.isArray(d.recommendations) ? d.recommendations : [],
        createdAtIso: toIsoString(d.createdAt),
      })),
    ),
  };
}

async function fetchCollection(collectionName: string, uid: string): Promise<Array<Record<string, unknown> & { id: string }>> {
  try {
    const q = query(collection(db, collectionName), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Record<string, unknown>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function saveSafetyInspection(
  uid: string,
  record: Omit<SafetyInspectionRecord, 'id' | 'ownerId' | 'createdAtIso' | 'previewUrl'>,
): Promise<string> {
  const path = 'safetyInspections';
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      siteName: record.siteName.slice(0, 140),
      siteZone: record.siteZone.slice(0, 100),
      imageName: record.imageName.slice(0, 160),
      workersDetected: Math.max(0, Math.round(record.workersDetected)),
      helmetsMissing: Math.max(0, Math.round(record.helmetsMissing)),
      vestsMissing: Math.max(0, Math.round(record.vestsMissing)),
      complianceRate: Number(record.complianceRate),
      riskLevel: record.riskLevel,
      findings: record.findings.slice(0, 25),
      summary: record.summary.slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCrackAnalysis(
  uid: string,
  record: Omit<CrackAnalysisRecord, 'id' | 'ownerId' | 'createdAtIso' | 'previewUrl'>,
): Promise<string> {
  const path = 'crackAnalyses';
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      structureName: record.structureName.slice(0, 140),
      elementType: record.elementType.slice(0, 80),
      imageName: record.imageName.slice(0, 160),
      cracksDetected: Math.max(0, Math.round(record.cracksDetected)),
      maxSeverity: record.maxSeverity,
      estimatedMaxWidthMm: Number(record.estimatedMaxWidthMm),
      cracks: record.cracks.slice(0, 25),
      structuralRecommendation: record.structuralRecommendation.slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveProjectSchedule(
  uid: string,
  record: Omit<ProjectScheduleRecord, 'id' | 'ownerId' | 'createdAtIso'>,
): Promise<string> {
  const path = 'projectSchedules';
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      projectTitle: record.projectTitle.slice(0, 140),
      projectType: record.projectType.slice(0, 80),
      areaSqFt: Math.max(1, Number(record.areaSqFt)),
      floors: Math.max(1, Math.round(record.floors)),
      startDate: record.startDate.slice(0, 20),
      totalDurationWeeks: Math.max(1, Math.round(record.totalDurationWeeks)),
      phases: record.phases.slice(0, 25),
      criticalPathNote: record.criticalPathNote.slice(0, 1500),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCostEstimate(
  uid: string,
  record: Omit<CostEstimateRecord, 'id' | 'ownerId' | 'createdAtIso'>,
): Promise<string> {
  const path = 'costEstimates';
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      estimateTitle: record.estimateTitle.slice(0, 140),
      projectType: record.projectType.slice(0, 80),
      currency: record.currency.slice(0, 10),
      contingencyPct: Number(record.contingencyPct),
      overheadPct: Number(record.overheadPct),
      totalMaterialCost: Number(record.totalMaterialCost),
      totalEstimatedCost: Number(record.totalEstimatedCost),
      items: record.items.slice(0, 50),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveAiReport(
  uid: string,
  record: Omit<AiReportRecord, 'id' | 'ownerId' | 'createdAtIso'>,
): Promise<string> {
  const path = 'aiReports';
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      reportTitle: record.reportTitle.slice(0, 160),
      projectName: record.projectName.slice(0, 140),
      inspectorName: record.inspectorName.slice(0, 120),
      overallRiskRating: record.overallRiskRating,
      executiveSummary: record.executiveSummary.slice(0, 3000),
      safetyOverview: record.safetyOverview.slice(0, 2500),
      structuralOverview: record.structuralOverview.slice(0, 2500),
      scheduleCostOverview: record.scheduleCostOverview.slice(0, 2500),
      recommendations: record.recommendations.slice(0, 15),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFirestoreRecord(collectionName: string, docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}
