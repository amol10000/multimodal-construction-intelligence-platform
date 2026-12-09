import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Trash2,
} from 'lucide-react';
import { postJson } from '../lib/apiClient';
import { downloadEngineeringPdf } from '../lib/pdfGenerator';
import type {
  AiReportRecord,
  CostEstimateRecord,
  CrackAnalysisRecord,
  ProjectScheduleRecord,
  ReportRiskRating,
  SafetyInspectionRecord,
} from '../types/platform';

interface ReportGenerationModuleProps {
  reports: AiReportRecord[];
  safetyInspections: SafetyInspectionRecord[];
  crackAnalyses: CrackAnalysisRecord[];
  projectSchedules: ProjectScheduleRecord[];
  costEstimates: CostEstimateRecord[];
  onSaveReport: (
    record: Omit<AiReportRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
}

interface ReportApiResponse {
  reportTitle: string;
  overallRiskRating: ReportRiskRating;
  executiveSummary: string;
  safetyOverview: string;
  structuralOverview: string;
  scheduleCostOverview: string;
  recommendations: string[];
}

export function ReportGenerationModule({
  reports,
  safetyInspections,
  crackAnalyses,
  projectSchedules,
  costEstimates,
  onSaveReport,
  onDeleteReport,
}: ReportGenerationModuleProps) {
  const [projectName, setProjectName] = useState(
    projectSchedules[0]?.projectTitle ||
      safetyInspections[0]?.siteName ||
      'Metro Commercial Tower',
  );
  const [projectNameEdited, setProjectNameEdited] = useState(false);
  const [inspectorName, setInspectorName] = useState('Civil Engineering Team');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeReport, setActiveReport] = useState<AiReportRecord | null>(reports[0] || null);

  useEffect(() => {
    if (!activeReport && reports.length > 0) {
      setActiveReport(reports[0]);
    }
  }, [reports, activeReport]);

  useEffect(() => {
    if (!projectNameEdited) {
      const derivedName =
        projectSchedules[0]?.projectTitle ||
        safetyInspections[0]?.siteName ||
        crackAnalyses[0]?.structureName ||
        costEstimates[0]?.estimateTitle;
      if (derivedName) {
        setProjectName(derivedName);
      }
    }
  }, [projectNameEdited, projectSchedules, safetyInspections, crackAnalyses, costEstimates]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setErrorMsg('');
    try {
      const payload = await postJson<ReportApiResponse>('/api/reports/generate', {
        projectName: projectName.trim() || 'Construction Portfolio',
        inspectorName: inspectorName.trim() || 'Site Engineer',
        safetyInspections: safetyInspections.map((s) => ({
          siteName: s.siteName,
          siteZone: s.siteZone,
          workersDetected: s.workersDetected,
          helmetsMissing: s.helmetsMissing,
          vestsMissing: s.vestsMissing,
          complianceRate: s.complianceRate,
          riskLevel: s.riskLevel,
          findings: s.findings.slice(0, 8).map((f) => ({
            label: f.label,
            category: f.category,
            severity: f.severity,
            description: f.description,
          })),
          summary: s.summary,
        })),
        crackAnalyses: crackAnalyses.map((c) => ({
          structureName: c.structureName,
          elementType: c.elementType,
          cracksDetected: c.cracksDetected,
          maxSeverity: c.maxSeverity,
          estimatedMaxWidthMm: c.estimatedMaxWidthMm,
          cracks: c.cracks.slice(0, 8).map((cr) => ({
            crackType: cr.crackType,
            severity: cr.severity,
            estimatedWidthMm: cr.estimatedWidthMm,
            estimatedLengthCm: cr.estimatedLengthCm,
          })),
          structuralRecommendation: c.structuralRecommendation,
        })),
        schedules: projectSchedules.map((p) => ({
          projectTitle: p.projectTitle,
          projectType: p.projectType,
          areaSqFt: p.areaSqFt,
          floors: p.floors,
          startDate: p.startDate,
          totalDurationWeeks: p.totalDurationWeeks,
          phaseCount: p.phases.length,
          criticalPathNote: p.criticalPathNote,
        })),
        costEstimates: costEstimates.map((est) => ({
          estimateTitle: est.estimateTitle,
          projectType: est.projectType,
          currency: est.currency,
          contingencyPct: est.contingencyPct,
          overheadPct: est.overheadPct,
          totalMaterialCost: est.totalMaterialCost,
          totalEstimatedCost: est.totalEstimatedCost,
          itemCount: est.items.length,
        })),
      });

      const recordPayload = {
        reportTitle: String(payload.reportTitle || `${projectName} — Engineering Audit`),
        projectName: projectName.trim() || 'Construction Portfolio',
        inspectorName: inspectorName.trim() || 'Site Engineer',
        overallRiskRating: payload.overallRiskRating || 'Moderate',
        executiveSummary: String(payload.executiveSummary || ''),
        safetyOverview: String(payload.safetyOverview || ''),
        structuralOverview: String(payload.structuralOverview || ''),
        scheduleCostOverview: String(payload.scheduleCostOverview || ''),
        recommendations: Array.isArray(payload.recommendations) ? payload.recommendations : [],
      };

      await onSaveReport(recordPayload);
      setActiveReport({
        id: `preview-${Date.now()}`,
        ownerId: 'active',
        createdAtIso: new Date().toISOString(),
        ...recordPayload,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Report generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">AI Report Generation</h1>
        <p className="text-sm text-slate-600 mt-1">
          Synthesize findings from Safety Analysis, Crack Detection, Project Planning, and Cost
          Estimation into downloadable engineering PDF reports.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Report Configuration Panel */}
        <form
          onSubmit={handleGenerate}
          className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Report Configuration
          </h2>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Project Name</span>
            <input
              type="text"
              required
              maxLength={140}
              value={projectName}
              onChange={(e) => {
                setProjectNameEdited(true);
                setProjectName(e.target.value);
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Lead Inspector / Author</span>
            <input
              type="text"
              required
              maxLength={120}
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <p className="text-xs font-semibold text-slate-800">Included Data Sources</p>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 font-mono tabular-nums">
              <div>Safety runs: {safetyInspections.length}</div>
              <div>Crack scans: {crackAnalyses.length}</div>
              <div>Schedules: {projectSchedules.length}</div>
              <div>Estimates: {costEstimates.length}</div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Synthesizing Report...
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 text-amber-400" />
                Generate AI Report
              </>
            )}
          </button>
        </form>

        {/* Report Document Preview */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {!activeReport ? (
            <div className="py-16 text-center space-y-2">
              <FileText className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">No engineering report generated</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click Generate AI Report to synthesize your recorded site data and export a
                formatted PDF document.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-medium text-amber-700">
                    {activeReport.projectName} · Risk Rating: {activeReport.overallRiskRating}
                  </p>
                  <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
                    {activeReport.reportTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Prepared by {activeReport.inspectorName} ·{' '}
                    {new Date(activeReport.createdAtIso).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadEngineeringPdf(
                      activeReport,
                      safetyInspections,
                      crackAnalyses,
                      projectSchedules,
                      costEstimates,
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  Download PDF Report
                </button>
              </div>

              <div className="space-y-5 text-sm text-slate-700 leading-relaxed">
                <section className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-900">1. Executive Summary</h3>
                  <p>{activeReport.executiveSummary}</p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-900">
                    2. Site Safety & PPE Compliance Overview
                  </h3>
                  <p>{activeReport.safetyOverview}</p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-900">
                    3. Structural Concrete Assessment
                  </h3>
                  <p>{activeReport.structuralOverview}</p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-900">
                    4. Schedule & Budget Alignment
                  </h3>
                  <p>{activeReport.scheduleCostOverview}</p>
                </section>

                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900">
                    5. Prioritized Recommendations
                  </h3>
                  <ul className="space-y-2">
                    {activeReport.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Saved Reports History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Saved Engineering Reports</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {reports.length} saved
          </span>
        </div>
        {reports.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Generated reports appear here for instant review and PDF re-export.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-6">Report Title</th>
                  <th className="py-2.5 px-4">Project</th>
                  <th className="py-2.5 px-4">Risk Rating</th>
                  <th className="py-2.5 px-4">Created</th>
                  <th className="py-2.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-6">
                      <button
                        type="button"
                        onClick={() => setActiveReport(rep)}
                        className="font-medium text-slate-900 hover:text-amber-700 text-left"
                      >
                        {rep.reportTitle}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{rep.projectName}</td>
                    <td className="py-2.5 px-4 text-xs font-medium text-slate-700">
                      {rep.overallRiskRating}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-500">
                      {new Date(rep.createdAtIso).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          downloadEngineeringPdf(
                            rep,
                            safetyInspections,
                            crackAnalyses,
                            projectSchedules,
                            costEstimates,
                          )
                        }
                        aria-label={`Download PDF ${rep.reportTitle}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-700 hover:text-amber-800 mr-2"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReport(rep.id)}
                        aria-label={`Delete ${rep.reportTitle}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
