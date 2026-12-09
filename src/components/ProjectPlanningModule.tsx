import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  CheckSquare,
  Loader2,
  Trash2,
  Users,
} from 'lucide-react';
import { postJson } from '../lib/apiClient';
import type { ProjectScheduleRecord, SchedulePhase } from '../types/platform';

interface ProjectPlanningModuleProps {
  schedules: ProjectScheduleRecord[];
  onSaveSchedule: (
    record: Omit<ProjectScheduleRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
}

const PROJECT_TYPES = [
  'Commercial Mid-Rise',
  'Residential Apartment',
  'Industrial Warehouse',
  'Civic Infrastructure',
  'Hospital / Healthcare',
];

function addWeeksToDate(startIso: string, weeks: number): string {
  const parsed = new Date(startIso);
  if (Number.isNaN(parsed.getTime())) return '—';
  const end = new Date(parsed.getTime() + weeks * 7 * 24 * 60 * 60 * 1000);
  return end.toISOString().slice(0, 10);
}

export function ProjectPlanningModule({
  schedules,
  onSaveSchedule,
  onDeleteSchedule,
}: ProjectPlanningModuleProps) {
  const [projectTitle, setProjectTitle] = useState('Apex Commercial Office Tower');
  const [projectType, setProjectType] = useState('Commercial Mid-Rise');
  const [areaSqFt, setAreaSqFt] = useState<number>(45000);
  const [floors, setFloors] = useState<number>(6);
  const [startDate, setStartDate] = useState('2026-06-01');
  const [location, setLocation] = useState('Metro Business District');
  const [specialRequirements, setSpecialRequirements] = useState(
    'Two-level basement parking, LEED Gold MEP commissioning, strict urban noise windows.',
  );
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeSchedule, setActiveSchedule] = useState<ProjectScheduleRecord | null>(
    schedules[0] || null,
  );

  useEffect(() => {
    if (!activeSchedule && schedules.length > 0) {
      setActiveSchedule(schedules[0]);
    }
  }, [schedules, activeSchedule]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectTitle.trim()) {
      setErrorMsg('Please enter a project title.');
      return;
    }
    setGenerating(true);
    setErrorMsg('');
    try {
      const payload = await postJson<{
        totalDurationWeeks: number;
        phases: SchedulePhase[];
        criticalPathNote: string;
      }>('/api/planning/generate', {
        projectTitle: projectTitle.trim(),
        projectType,
        areaSqFt: Math.max(200, Number(areaSqFt) || 10000),
        floors: Math.max(1, Math.round(Number(floors) || 1)),
        startDate,
        location: location.trim(),
        specialRequirements: specialRequirements.trim(),
      });

      const recordPayload = {
        projectTitle: projectTitle.trim(),
        projectType,
        areaSqFt: Math.max(200, Number(areaSqFt) || 10000),
        floors: Math.max(1, Math.round(Number(floors) || 1)),
        startDate,
        totalDurationWeeks: Number(payload.totalDurationWeeks) || 24,
        phases: Array.isArray(payload.phases) ? payload.phases : [],
        criticalPathNote: String(payload.criticalPathNote || ''),
      };

      await onSaveSchedule(recordPayload);
      setActiveSchedule({
        id: `preview-${Date.now()}`,
        ownerId: 'active',
        createdAtIso: new Date().toISOString(),
        ...recordPayload,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Schedule generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const totalWeeks = Math.max(1, activeSchedule?.totalDurationWeeks || 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Project Planning</h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter project specifications to generate a phased construction timeline, crew
          allocations, and critical path milestones.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Project Parameters Form */}
        <form
          onSubmit={handleGenerate}
          className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Project Parameters
          </h2>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Project Title</span>
            <input
              type="text"
              required
              maxLength={140}
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Building Classification</span>
            <select
              value={projectType}
              onChange={(e) => setProjectType(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              {PROJECT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Area (sq ft)</span>
              <input
                type="number"
                min={200}
                max={10000000}
                required
                value={areaSqFt}
                onChange={(e) => setAreaSqFt(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Floors</span>
              <input
                type="number"
                min={1}
                max={160}
                required
                value={floors}
                onChange={(e) => setFloors(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Target Start Date</span>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Site Location</span>
              <input
                type="text"
                maxLength={100}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">
              Engineering & Site Constraints
            </span>
            <textarea
              rows={3}
              maxLength={400}
              value={specialRequirements}
              onChange={(e) => setSpecialRequirements(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </label>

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
                Generating Schedule...
              </>
            ) : (
              <>
                <CalendarRange className="w-4 h-4 text-amber-400" />
                Generate Project Schedule
              </>
            )}
          </button>
        </form>

        {/* Gantt Timeline & Phase Breakdown */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {!activeSchedule ? (
            <div className="py-16 text-center space-y-2">
              <CalendarRange className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">No project schedule active</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Configure your building scope on the left and click Generate Project Schedule to
                build an interactive Gantt timeline and phase plan.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {activeSchedule.projectTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeSchedule.projectType} · {activeSchedule.areaSqFt.toLocaleString()} sq ft
                    · {activeSchedule.floors} floors
                  </p>
                </div>
                <div className="flex items-center gap-6 text-xs">
                  <div>
                    <p className="text-slate-500">Total Duration</p>
                    <p className="text-base font-semibold text-slate-900 font-mono tabular-nums">
                      {activeSchedule.totalDurationWeeks} weeks
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Est. Completion</p>
                    <p className="text-base font-semibold text-slate-900 font-mono tabular-nums">
                      {addWeeksToDate(
                        activeSchedule.startDate,
                        activeSchedule.totalDurationWeeks,
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Gantt Bars */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium text-slate-700">Master Phase Timeline</span>
                  <span className="font-mono tabular-nums">
                    Weeks 1 — {totalWeeks}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {activeSchedule.phases.map((phase, idx) => {
                    const leftPct = ((phase.startWeek - 1) / totalWeeks) * 100;
                    const widthPct = Math.max(4, (phase.durationWeeks / totalWeeks) * 100);
                    return (
                      <div key={phase.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-3">
                          <span className="font-medium text-slate-800 truncate">
                            {idx + 1}. {phase.phaseName}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500 shrink-0">
                            W{phase.startWeek}–W{phase.startWeek + phase.durationWeeks - 1} (
                            {phase.durationWeeks}w · {phase.crewSize} crew)
                          </span>
                        </div>
                        <div className="w-full h-5 bg-slate-100 rounded relative overflow-hidden">
                          <div
                            style={{
                              left: `${Math.min(96, leftPct)}%`,
                              width: `${Math.min(100 - leftPct, widthPct)}%`,
                            }}
                            className={`absolute top-0 bottom-0 rounded ${
                              idx % 3 === 0
                                ? 'bg-slate-900'
                                : idx % 3 === 1
                                  ? 'bg-amber-600'
                                  : 'bg-sky-700'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <p className="text-xs font-semibold text-slate-800">Critical Path Summary</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {activeSchedule.criticalPathNote}
                </p>
              </div>

              {/* Detailed Phase Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                      <th className="py-2.5 px-4">Phase</th>
                      <th className="py-2.5 px-3">Weeks</th>
                      <th className="py-2.5 px-3 text-right">Crew</th>
                      <th className="py-2.5 px-3">Milestone</th>
                      <th className="py-2.5 px-4">Key Deliverables</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {activeSchedule.phases.map((phase) => (
                      <tr key={phase.id} className="hover:bg-slate-50 align-top">
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          <div>{phase.phaseName}</div>
                          <div className="text-[11px] text-slate-500">{phase.category}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          W{phase.startWeek}–W{phase.startWeek + phase.durationWeeks - 1}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3 text-slate-400" />
                            {phase.crewSize}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{phase.milestone}</td>
                        <td className="py-2.5 px-4 text-slate-600">
                          <ul className="space-y-0.5">
                            {phase.deliverables.map((d, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <CheckSquare className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                                <span>{d}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Saved Schedules History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Saved Project Schedules</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {schedules.length} saved
          </span>
        </div>
        {schedules.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Generated construction schedules appear here and persist across sessions.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-6">Project Title</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4 text-right">Area (sq ft)</th>
                  <th className="py-2.5 px-4 text-right">Duration</th>
                  <th className="py-2.5 px-4">Start Date</th>
                  <th className="py-2.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {schedules.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-6">
                      <button
                        type="button"
                        onClick={() => setActiveSchedule(item)}
                        className="font-medium text-slate-900 hover:text-amber-700 text-left"
                      >
                        {item.projectTitle}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{item.projectType}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {item.areaSqFt.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {item.totalDurationWeeks} wks
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600">
                      {item.startDate}
                    </td>
                    <td className="py-2.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteSchedule(item.id)}
                        aria-label={`Delete ${item.projectTitle}`}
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
