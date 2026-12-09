import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarRange,
  Calculator,
  FileText,
  HardHat,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { ComparisonBarChart, DonutBreakdownChart } from './Charts';
import { ProjectLinksButtons } from './ProjectLinksButtons';
import type {
  AiReportRecord,
  CostEstimateRecord,
  CrackAnalysisRecord,
  ModuleId,
  ProjectScheduleRecord,
  SafetyInspectionRecord,
} from '../types/platform';

interface OverviewDashboardProps {
  onNavigate: (module: ModuleId) => void;
  safetyInspections: SafetyInspectionRecord[];
  crackAnalyses: CrackAnalysisRecord[];
  projectSchedules: ProjectScheduleRecord[];
  costEstimates: CostEstimateRecord[];
  aiReports: AiReportRecord[];
}

export function OverviewDashboard({
  onNavigate,
  safetyInspections,
  crackAnalyses,
  projectSchedules,
  costEstimates,
  aiReports,
}: OverviewDashboardProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const avgCompliance =
    safetyInspections.length > 0
      ? Math.round(
          (safetyInspections.reduce((acc, s) => acc + s.complianceRate, 0) /
            safetyInspections.length) *
            10,
        ) / 10
      : null;

  const totalViolations = safetyInspections.reduce(
    (acc, s) => acc + s.helmetsMissing + s.vestsMissing,
    0,
  );

  const totalCracks = crackAnalyses.reduce((acc, c) => acc + c.cracksDetected, 0);
  const latestCrackSeverity = crackAnalyses[0]?.maxSeverity || 'None logged';

  const latestSchedule = projectSchedules[0];
  const latestEstimate = costEstimates[0];

  const safetyChartData = safetyInspections
    .slice(0, 6)
    .reverse()
    .map((item) => ({
      label: item.siteZone || item.siteName,
      value: item.workersDetected,
      secondaryValue: item.helmetsMissing + item.vestsMissing,
      color: '#0f172a',
      secondaryColor: '#dc2626',
    }));

  const costSlices = latestEstimate
    ? Object.entries(
        latestEstimate.items.reduce<Record<string, number>>((acc, item) => {
          acc[item.category] = (acc[item.category] || 0) + item.quantity * item.unitPrice;
          return acc;
        }, {}),
      ).map(([label, value], idx) => {
        const colors = ['#0f172a', '#d97706', '#0284c7', '#16a34a', '#64748b'];
        return { label, value, color: colors[idx % colors.length] };
      })
    : [
        { label: 'Safety Runs', value: safetyInspections.length, color: '#d97706' },
        { label: 'Crack Scans', value: crackAnalyses.length, color: '#dc2626' },
        { label: 'Schedules', value: projectSchedules.length, color: '#0284c7' },
        { label: 'Cost Estimates', value: costEstimates.length, color: '#16a34a' },
        { label: 'PDF Reports', value: aiReports.length, color: '#0f172a' },
      ];

  const recentEvents = [
    ...safetyInspections.map((s) => ({
      id: `s-${s.id}`,
      module: 'Safety Analysis',
      title: `${s.siteName} · ${s.siteZone}`,
      metric: `${s.complianceRate}% compliant (${s.helmetsMissing} helmets, ${s.vestsMissing} vests missing)`,
      status: s.riskLevel,
      createdAtIso: s.createdAtIso,
      target: 'safety' as ModuleId,
    })),
    ...crackAnalyses.map((c) => ({
      id: `c-${c.id}`,
      module: 'Crack Detection',
      title: `${c.structureName} · ${c.elementType}`,
      metric: `${c.cracksDetected} cracks (${c.estimatedMaxWidthMm} mm max)`,
      status: c.maxSeverity,
      createdAtIso: c.createdAtIso,
      target: 'cracks' as ModuleId,
    })),
    ...projectSchedules.map((p) => ({
      id: `p-${p.id}`,
      module: 'Project Planning',
      title: p.projectTitle,
      metric: `${p.totalDurationWeeks} weeks · ${p.phases.length} phases`,
      status: 'Planned',
      createdAtIso: p.createdAtIso,
      target: 'planning' as ModuleId,
    })),
    ...costEstimates.map((e) => ({
      id: `e-${e.id}`,
      module: 'Cost Estimation',
      title: e.estimateTitle,
      metric: `${e.currency} ${e.totalEstimatedCost.toLocaleString()}`,
      status: `${e.items.length} items`,
      createdAtIso: e.createdAtIso,
      target: 'costing' as ModuleId,
    })),
    ...aiReports.map((r) => ({
      id: `r-${r.id}`,
      module: 'AI Report',
      title: r.reportTitle,
      metric: r.projectName,
      status: r.overallRiskRating,
      createdAtIso: r.createdAtIso,
      target: 'reports' as ModuleId,
    })),
  ]
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
    .slice(0, 8);

  const moduleCards: Array<{
    id: ModuleId;
    title: string;
    description: string;
    stat: string;
    actionLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'safety',
      title: 'Safety Analysis',
      description: 'Detect missing helmets, high-vis safety vests, and site hazards from photos.',
      stat: `${safetyInspections.length} inspection${safetyInspections.length === 1 ? '' : 's'}`,
      actionLabel: 'Inspect Site',
      icon: HardHat,
    },
    {
      id: 'cracks',
      title: 'Crack Detection',
      description: 'Localize concrete cracks, measure width severity, and generate ACI guidance.',
      stat: `${crackAnalyses.length} scan${crackAnalyses.length === 1 ? '' : 's'}`,
      actionLabel: 'Scan Concrete',
      icon: ScanSearch,
    },
    {
      id: 'planning',
      title: 'Project Planning',
      description: 'Generate multi-phase construction schedules, crew allocations, and timelines.',
      stat: `${projectSchedules.length} schedule${projectSchedules.length === 1 ? '' : 's'}`,
      actionLabel: 'Build Schedule',
      icon: CalendarRange,
    },
    {
      id: 'costing',
      title: 'Cost Estimation',
      description: 'Calculate material takeoffs, unit rates, overhead, and project contingency.',
      stat: `${costEstimates.length} estimate${costEstimates.length === 1 ? '' : 's'}`,
      actionLabel: 'Estimate Cost',
      icon: Calculator,
    },
    {
      id: 'reports',
      title: 'AI Report Generation',
      description: 'Synthesize cross-module findings and download formatted engineering PDFs.',
      stat: `${aiReports.length} report${aiReports.length === 1 ? '' : 's'}`,
      actionLabel: 'Generate PDF',
      icon: FileText,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 min-h-[220px] flex items-end">
        {!heroImgFailed ? (
          <img
            src="/src/assets/images/construction_site_overview_1796810300671.jpg"
            alt="Active commercial high-rise construction site with structural framing and tower crane"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/75 to-slate-900/35" />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-amber-400 tracking-wide">
              Site Inspection · Structural Vision · Planning & Costing
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-white leading-tight">
              Multimodal Construction Intelligence Platform
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed max-w-xl">
              Inspect jobsite PPE compliance, map structural concrete fractures, plan phased build
              timelines, calculate material costs, and export engineering PDF reports from one
              unified workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Start Safety Inspection
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">PPE Safety Compliance</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {avgCompliance !== null ? `${avgCompliance}%` : '—'}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            {totalViolations > 0 ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>{totalViolations} missing PPE item{totalViolations === 1 ? '' : 's'} logged</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{safetyInspections.length} site check{safetyInspections.length === 1 ? '' : 's'} recorded</span>
              </>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Concrete Cracks Detected</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {crackAnalyses.length > 0 ? totalCracks : '—'}
          </p>
          <p className="text-xs text-slate-600">
            Peak severity: <span className="font-medium text-slate-900">{latestCrackSeverity}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Active Schedule Span</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {latestSchedule ? `${latestSchedule.totalDurationWeeks} wks` : '—'}
          </p>
          <p className="text-xs text-slate-600 truncate">
            {latestSchedule
              ? `${latestSchedule.projectTitle} · ${latestSchedule.phases.length} phases`
              : 'No schedule generated yet'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Latest Cost Estimate</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {latestEstimate
              ? `${latestEstimate.currency} ${Math.round(latestEstimate.totalEstimatedCost).toLocaleString()}`
              : '—'}
          </p>
          <p className="text-xs text-slate-600 truncate">
            {latestEstimate
              ? `${latestEstimate.estimateTitle} · ${latestEstimate.items.length} line items`
              : 'No cost estimate saved yet'}
          </p>
        </div>
      </section>

      {/* Visual Analytics */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Site Workforce vs. PPE Violations
              </h2>
              <p className="text-xs text-slate-500">
                Workers detected (slate) compared to missing helmets & vests (crimson)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="text-xs font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap shrink-0"
            >
              Open Safety Analysis
            </button>
          </div>
          <ComparisonBarChart
            data={safetyChartData}
            primaryLabel="Workers"
            secondaryLabel="Missing PPE"
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {latestEstimate ? 'Material Cost Distribution' : 'Platform Activity Mix'}
              </h2>
              <p className="text-xs text-slate-500">
                {latestEstimate
                  ? latestEstimate.estimateTitle
                  : 'Breakdown across recorded workspace operations'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(latestEstimate ? 'costing' : 'reports')}
              className="text-xs font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap shrink-0"
            >
              {latestEstimate ? 'Adjust Costing' : 'View Reports'}
            </button>
          </div>
          <DonutBreakdownChart
            slices={costSlices}
            centerLabel={latestEstimate ? 'Materials' : 'Records'}
            centerValue={
              latestEstimate
                ? `${latestEstimate.currency} ${Math.round(latestEstimate.totalMaterialCost).toLocaleString()}`
                : String(
                    safetyInspections.length +
                      crackAnalyses.length +
                      projectSchedules.length +
                      costEstimates.length +
                      aiReports.length,
                  )
            }
          />
        </div>
      </section>

      {/* Five Modules Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Engineering Modules</h2>
          <span className="text-xs text-slate-500">Select a module to begin analysis</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {moduleCards.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 font-mono tabular-nums">
                      {mod.stat}
                    </span>
                    <Icon className="w-5 h-5 text-amber-600 shrink-0" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{mod.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{mod.description}</p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate(mod.id)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-amber-500 hover:text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {mod.actionLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Operations Log */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Recent Workspace Operations</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {recentEvents.length} recent
          </span>
        </div>
        {recentEvents.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700">
              No inspections, plans, or estimates recorded yet.
            </p>
            <p className="text-xs text-slate-500">
              Run Safety Analysis or Crack Detection with your own photos or built-in sample site
              imagery to populate live operational metrics.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-6">Module</th>
                  <th className="py-2.5 px-4">Subject</th>
                  <th className="py-2.5 px-4">Measured Output</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-6 font-medium text-slate-900 whitespace-nowrap">
                      {ev.module}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 max-w-xs truncate">{ev.title}</td>
                    <td className="py-2.5 px-4 text-slate-600 font-mono text-xs tabular-nums whitespace-nowrap">
                      {ev.metric}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {ev.status}
                    </td>
                    <td className="py-2.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigate(ev.target)}
                        className="text-xs font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap shrink-0"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* About Project Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900">About Project</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Multimodal Construction Intelligence Platform integrates computer vision PPE safety
            audits, structural concrete crack detection, AI-assisted project scheduling, material
            bill-of-quantities cost estimation, and automated PDF engineering report synthesis on a
            React, TypeScript, Express, Gemini AI, and Firebase stack.
          </p>
        </div>
        <div className="shrink-0">
          <ProjectLinksButtons variant="light" />
        </div>
      </section>
    </div>
  );
}
