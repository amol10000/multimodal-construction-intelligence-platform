import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Building2,
  Calculator,
  CalendarRange,
  ChevronRight,
  FileText,
  HardHat,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  ScanSearch,
  X,
} from 'lucide-react';
import { AuthGatePage } from './components/AuthGatePage';
import { OverviewDashboard } from './components/OverviewDashboard';
import { SafetyAnalysisModule } from './components/SafetyAnalysisModule';
import { CrackDetectionModule } from './components/CrackDetectionModule';
import { ProjectPlanningModule } from './components/ProjectPlanningModule';
import { CostEstimationModule } from './components/CostEstimationModule';
import { ReportGenerationModule } from './components/ReportGenerationModule';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import {
  deleteFirestoreRecord,
  ensureUserProfile,
  loadAllUserRecords,
  saveAiReport,
  saveCostEstimate,
  saveCrackAnalysis,
  saveProjectSchedule,
  saveSafetyInspection,
} from './lib/firestoreStore';
import {
  LOGIN_PATH,
  MODULE_TO_PATH,
  normalizePathname,
  resolveModuleFromPath,
} from './lib/routes';
import type {
  AiReportRecord,
  CostEstimateRecord,
  CrackAnalysisRecord,
  ModuleId,
  ProjectScheduleRecord,
  SafetyInspectionRecord,
} from './types/platform';

interface WorkspaceState {
  safetyInspections: SafetyInspectionRecord[];
  crackAnalyses: CrackAnalysisRecord[];
  projectSchedules: ProjectScheduleRecord[];
  costEstimates: CostEstimateRecord[];
  aiReports: AiReportRecord[];
}

const EMPTY_WORKSPACE: WorkspaceState = {
  safetyInspections: [],
  crackAnalyses: [],
  projectSchedules: [],
  costEstimates: [],
  aiReports: [],
};

const NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'safety', label: 'Safety Analysis', icon: HardHat },
  { id: 'cracks', label: 'Crack Detection', icon: ScanSearch },
  { id: 'planning', label: 'Project Planning', icon: CalendarRange },
  { id: 'costing', label: 'Cost Estimation', icon: Calculator },
  { id: 'reports', label: 'AI Reports', icon: FileText },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>(() => {
    return resolveModuleFromPath(window.location.pathname) ?? 'overview';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState('');
  const [workspace, setWorkspace] = useState<WorkspaceState>(EMPTY_WORKSPACE);

  const navigateToModule = useCallback(
    (moduleId: ModuleId, replace = false) => {
      if (!user) {
        if (normalizePathname(window.location.pathname) !== LOGIN_PATH) {
          window.history.replaceState(null, '', LOGIN_PATH);
        }
        return;
      }
      setActiveModule(moduleId);
      const targetPath = MODULE_TO_PATH[moduleId];
      if (normalizePathname(window.location.pathname) !== targetPath) {
        if (replace) {
          window.history.replaceState(null, '', targetPath);
        } else {
          window.history.pushState(null, '', targetPath);
        }
      }
    },
    [user],
  );

  // Enforce route protection on initial auth resolution & browser history navigation
  useEffect(() => {
    const syncRouteWithAuth = () => {
      if (!authReady) return;
      const currentPath = normalizePathname(window.location.pathname);

      if (!user) {
        if (currentPath !== LOGIN_PATH) {
          window.history.replaceState(null, '', LOGIN_PATH);
        }
        return;
      }

      if (currentPath === '/' || currentPath === LOGIN_PATH) {
        setActiveModule('overview');
        window.history.replaceState(null, '', MODULE_TO_PATH.overview);
        return;
      }

      const matched = resolveModuleFromPath(currentPath);
      if (matched) {
        setActiveModule(matched);
      } else {
        setActiveModule('overview');
        window.history.replaceState(null, '', MODULE_TO_PATH.overview);
      }
    };

    syncRouteWithAuth();
    window.addEventListener('popstate', syncRouteWithAuth);
    return () => window.removeEventListener('popstate', syncRouteWithAuth);
  }, [authReady, user]);

  useEffect(() => {
    testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        const currentPath = normalizePathname(window.location.pathname);
        if (currentPath === '/' || currentPath === LOGIN_PATH) {
          setActiveModule('overview');
          window.history.replaceState(null, '', MODULE_TO_PATH.overview);
        } else {
          const matched = resolveModuleFromPath(currentPath);
          setActiveModule(matched ?? 'overview');
          if (!matched) {
            window.history.replaceState(null, '', MODULE_TO_PATH.overview);
          }
        }

        setLoadingData(true);
        setAuthError('');
        try {
          await ensureUserProfile(nextUser);
          const cloudData = await loadAllUserRecords(nextUser.uid);
          setWorkspace(cloudData);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Unable to sync cloud workspace.');
        } finally {
          setLoadingData(false);
        }
      } else {
        setWorkspace(EMPTY_WORKSPACE);
        setActiveModule('overview');
        if (normalizePathname(window.location.pathname) !== LOGIN_PATH) {
          window.history.replaceState(null, '', LOGIN_PATH);
        }
      }
    });
    return unsubscribe;
  }, []);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.',
      );
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    try {
      await signOutUser();
      setWorkspace(EMPTY_WORKSPACE);
      setMobileMenuOpen(false);
      window.history.replaceState(null, '', LOGIN_PATH);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign out failed.');
    }
  };

  // Gate 1: Hold rendering until Firebase Auth resolves any remembered session
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-amber-600" />
        <p className="text-sm font-medium text-slate-600">
          Verifying authentication session...
        </p>
      </div>
    );
  }

  // Gate 2: Unauthenticated visitors ONLY see the Login / Sign Up landing page
  if (!user) {
    return <AuthGatePage onGoogleAuth={handleSignIn} authError={authError} />;
  }

  const handleSaveSafety = async (
    record: Omit<SafetyInspectionRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => {
    const id = await saveSafetyInspection(user.uid, record);
    const fullRecord: SafetyInspectionRecord = {
      ...record,
      id,
      ownerId: user.uid,
      createdAtIso: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      safetyInspections: [fullRecord, ...prev.safetyInspections],
    }));
  };

  const handleDeleteSafety = async (id: string) => {
    await deleteFirestoreRecord('safetyInspections', id);
    setWorkspace((prev) => ({
      ...prev,
      safetyInspections: prev.safetyInspections.filter((x) => x.id !== id),
    }));
  };

  const handleSaveCrack = async (
    record: Omit<CrackAnalysisRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => {
    const id = await saveCrackAnalysis(user.uid, record);
    const fullRecord: CrackAnalysisRecord = {
      ...record,
      id,
      ownerId: user.uid,
      createdAtIso: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      crackAnalyses: [fullRecord, ...prev.crackAnalyses],
    }));
  };

  const handleDeleteCrack = async (id: string) => {
    await deleteFirestoreRecord('crackAnalyses', id);
    setWorkspace((prev) => ({
      ...prev,
      crackAnalyses: prev.crackAnalyses.filter((x) => x.id !== id),
    }));
  };

  const handleSaveSchedule = async (
    record: Omit<ProjectScheduleRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => {
    const id = await saveProjectSchedule(user.uid, record);
    const fullRecord: ProjectScheduleRecord = {
      ...record,
      id,
      ownerId: user.uid,
      createdAtIso: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      projectSchedules: [fullRecord, ...prev.projectSchedules],
    }));
  };

  const handleDeleteSchedule = async (id: string) => {
    await deleteFirestoreRecord('projectSchedules', id);
    setWorkspace((prev) => ({
      ...prev,
      projectSchedules: prev.projectSchedules.filter((x) => x.id !== id),
    }));
  };

  const handleSaveEstimate = async (
    record: Omit<CostEstimateRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => {
    const id = await saveCostEstimate(user.uid, record);
    const fullRecord: CostEstimateRecord = {
      ...record,
      id,
      ownerId: user.uid,
      createdAtIso: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      costEstimates: [fullRecord, ...prev.costEstimates],
    }));
  };

  const handleDeleteEstimate = async (id: string) => {
    await deleteFirestoreRecord('costEstimates', id);
    setWorkspace((prev) => ({
      ...prev,
      costEstimates: prev.costEstimates.filter((x) => x.id !== id),
    }));
  };

  const handleSaveReport = async (
    record: Omit<AiReportRecord, 'id' | 'ownerId' | 'createdAtIso'>,
  ) => {
    const id = await saveAiReport(user.uid, record);
    const fullRecord: AiReportRecord = {
      ...record,
      id,
      ownerId: user.uid,
      createdAtIso: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      aiReports: [fullRecord, ...prev.aiReports],
    }));
  };

  const handleDeleteReport = async (id: string) => {
    await deleteFirestoreRecord('aiReports', id);
    setWorkspace((prev) => ({
      ...prev,
      aiReports: prev.aiReports.filter((x) => x.id !== id),
    }));
  };

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeModule)?.label || 'Overview';

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            navigateToModule('overview');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <Building2 className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="font-display text-base font-semibold tracking-tight text-white">
            ConstructIQ
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary modules">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                navigateToModule(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-slate-800 text-amber-400'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2 shrink-0">
        <div className="text-xs">
          <p className="font-medium text-white truncate">
            {user.displayName || 'Site Engineer'}
          </p>
          <p className="text-slate-400 truncate">{user.email}</p>
        </div>
        <p className="text-[11px] text-emerald-400">Cloud Database Synced</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav className="flex items-center gap-1.5 text-sm min-w-0" aria-label="Breadcrumb">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Construction Intelligence
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 hidden sm:inline shrink-0" />
              <span className="font-semibold text-slate-900 truncate">{activeNavLabel}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {loadingData && (
              <span className="text-xs text-slate-500 whitespace-nowrap">Syncing records...</span>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1320px] w-full mx-auto space-y-6">
          {authError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {authError}
            </div>
          )}

          {activeModule === 'overview' && (
            <OverviewDashboard
              onNavigate={(mod) => navigateToModule(mod)}
              safetyInspections={workspace.safetyInspections}
              crackAnalyses={workspace.crackAnalyses}
              projectSchedules={workspace.projectSchedules}
              costEstimates={workspace.costEstimates}
              aiReports={workspace.aiReports}
            />
          )}

          {activeModule === 'safety' && (
            <SafetyAnalysisModule
              inspections={workspace.safetyInspections}
              onSaveInspection={handleSaveSafety}
              onDeleteInspection={handleDeleteSafety}
            />
          )}

          {activeModule === 'cracks' && (
            <CrackDetectionModule
              analyses={workspace.crackAnalyses}
              onSaveAnalysis={handleSaveCrack}
              onDeleteAnalysis={handleDeleteCrack}
            />
          )}

          {activeModule === 'planning' && (
            <ProjectPlanningModule
              schedules={workspace.projectSchedules}
              onSaveSchedule={handleSaveSchedule}
              onDeleteSchedule={handleDeleteSchedule}
            />
          )}

          {activeModule === 'costing' && (
            <CostEstimationModule
              estimates={workspace.costEstimates}
              onSaveEstimate={handleSaveEstimate}
              onDeleteEstimate={handleDeleteEstimate}
            />
          )}

          {activeModule === 'reports' && (
            <ReportGenerationModule
              reports={workspace.aiReports}
              safetyInspections={workspace.safetyInspections}
              crackAnalyses={workspace.crackAnalyses}
              projectSchedules={workspace.projectSchedules}
              costEstimates={workspace.costEstimates}
              onSaveReport={handleSaveReport}
              onDeleteReport={handleDeleteReport}
            />
          )}
        </main>
      </div>
    </div>
  );
}
