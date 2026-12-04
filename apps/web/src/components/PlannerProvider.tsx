"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ScenarioSelection, Semester } from "@uef-planner/domain";
import {
  api,
  type AuthUser,
  type CalendarFeedDto,
  type NotificationDto,
  type SemesterOverviewDto,
} from "@/lib/api";

export interface ToastMessage {
  id: string;
  tone: "success" | "warning" | "error" | "info";
  text: string;
}

interface PlannerContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  dataLoading: boolean;
  error: string | null;
  semesters: Semester[];
  activeSemester: Semester | null;
  overview: SemesterOverviewDto | null;
  feeds: CalendarFeedDto[];
  notifications: NotificationDto[];
  isDemoActive: boolean;
  theme: "light" | "dark";
  toasts: ToastMessage[];
  toggleTheme: () => void;
  pushToast: (tone: ToastMessage["tone"], text: string) => void;
  dismissToast: (id: string) => void;
  refreshAll: (preferredScenarioId?: string) => Promise<void>;
  selectSemester: (semesterId: string) => Promise<void>;
  switchScenario: (scenarioId: string) => Promise<void>;
  activateScenario: (scenarioId: string) => Promise<void>;
  applyGroupSwap: (params: {
    courseId: string;
    fromTeachingGroupId: string;
    toTeachingGroupId: string;
    targetScenarioId?: string;
  }) => Promise<void>;
  loadDemoMode: () => Promise<boolean>;
  resetDemoMode: () => Promise<void>;
  logout: () => Promise<void>;
  setUserDirect: (u: AuthUser | null) => void;
}

const PlannerContext = createContext<PlannerContextValue | undefined>(undefined);

export function PlannerProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [activeSemesterId, setActiveSemesterId] = useState<string | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | undefined>(undefined);
  const [overview, setOverview] = useState<SemesterOverviewDto | null>(null);
  const [feeds, setFeeds] = useState<CalendarFeedDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const hasInitializedRef = useRef(false);
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);

  const pushToast = useCallback((tone: ToastMessage["tone"], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem("opinto-planner-theme") ??
        window.localStorage.getItem("uef-planner-theme");
      if (saved === "dark" || saved === "light") {
        setTheme(saved);
        document.documentElement.setAttribute("data-theme", saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try {
        window.localStorage.setItem("opinto-planner-theme", next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const loadOverviewOnly = useCallback(async (semesterId: string, scenarioId?: string) => {
    setDataLoading(true);
    setError(null);
    try {
      const ov = await api.getSemesterOverview(semesterId, scenarioId);
      setOverview(ov);
      setSelectedScenarioId(ov.activeScenarioId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load schedule data";
      setError(msg);
    } finally {
      setDataLoading(false);
    }
  }, []);

  const loadSemesterData = useCallback(
    async (semesterId: string, scenarioId?: string) => {
      setDataLoading(true);
      setError(null);
      try {
        const [ov, fd, notifs] = await Promise.all([
          api.getSemesterOverview(semesterId, scenarioId),
          api.listFeeds().catch(() => [] as CalendarFeedDto[]),
          api.listNotifications().catch(() => [] as NotificationDto[]),
        ]);
        setOverview(ov);
        setSelectedScenarioId(ov.activeScenarioId);
        setFeeds(fd);
        setNotifications(notifs);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load schedule data";
        setError(msg);
      } finally {
        setDataLoading(false);
      }
    },
    [],
  );

  const refreshAll = useCallback(
    async (preferredScenarioId?: string) => {
      // Deduplicate concurrent refresh calls (e.g. React StrictMode double-mount)
      if (inFlightRefreshRef.current && !preferredScenarioId) {
        return inFlightRefreshRef.current;
      }

      const run = (async () => {
        if (!hasInitializedRef.current) {
          setAuthLoading(true);
        }
        setError(null);
        try {
          const currentUser = await api.me();
          setUser(currentUser);
          if (!currentUser) {
            setSemesters([]);
            setOverview(null);
            setFeeds([]);
            setNotifications([]);
            return;
          }
          const sems = await api.listSemesters();
          setSemesters(sems);
          const chosen =
            sems.find((s) => s.id === activeSemesterId) ??
            sems.find((s) => s.isActive) ??
            sems[0] ??
            null;
          if (chosen) {
            setActiveSemesterId(chosen.id);
            await loadSemesterData(chosen.id, preferredScenarioId ?? selectedScenarioId);
          } else {
            setOverview(null);
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : "Unable to connect to planner API");
        } finally {
          hasInitializedRef.current = true;
          setAuthLoading(false);
          inFlightRefreshRef.current = null;
        }
      })();

      if (!preferredScenarioId) {
        inFlightRefreshRef.current = run;
      }
      return run;
    },
    [activeSemesterId, loadSemesterData, selectedScenarioId],
  );

  useEffect(() => {
    void refreshAll();
  }, []);

  const selectSemester = useCallback(
    async (semesterId: string) => {
      setActiveSemesterId(semesterId);
      setSelectedScenarioId(undefined);
      await loadSemesterData(semesterId);
    },
    [loadSemesterData],
  );

  const switchScenario = useCallback(
    async (scenarioId: string) => {
      if (!activeSemesterId) return;
      setSelectedScenarioId(scenarioId);
      await loadOverviewOnly(activeSemesterId, scenarioId);
    },
    [activeSemesterId, loadOverviewOnly],
  );

  const activateScenario = useCallback(
    async (scenarioId: string) => {
      if (!activeSemesterId) return;
      await api.activateScenario(scenarioId);
      setSelectedScenarioId(scenarioId);
      await loadOverviewOnly(activeSemesterId, scenarioId);
      pushToast("success", "Scenario activated. Your timetable and dashboard are updated.");
    },
    [activeSemesterId, loadOverviewOnly, pushToast],
  );

  const applyGroupSwap = useCallback(
    async (params: {
      courseId: string;
      fromTeachingGroupId: string;
      toTeachingGroupId: string;
      targetScenarioId?: string;
    }) => {
      if (!overview || !activeSemesterId) return;
      const scenarioId = params.targetScenarioId ?? overview.activeScenarioId;
      const scenario = overview.scenarios.find((s) => s.id === scenarioId);
      if (!scenario) return;

      const updatedSelections: ScenarioSelection[] = scenario.selections
        .filter((s) => !(s.courseId === params.courseId && s.teachingGroupId === params.fromTeachingGroupId))
        .concat({
          courseId: params.courseId,
          teachingGroupId: params.toTeachingGroupId,
          isIncluded: true,
        });

      // Deduplicate by courseId + teachingGroupId
      const dedup = new Map<string, ScenarioSelection>();
      for (const sel of updatedSelections) {
        dedup.set(`${sel.courseId}:${sel.teachingGroupId}`, sel);
      }

      await api.updateScenarioSelections(scenarioId, Array.from(dedup.values()));
      await loadOverviewOnly(activeSemesterId, scenarioId);
      pushToast("success", "Teaching group updated and conflicts re-evaluated.");
    },
    [activeSemesterId, loadOverviewOnly, overview, pushToast],
  );

  const loadDemoMode = useCallback(async () => {
    try {
      const demoUser = await api.demoLogin();
      setUser(demoUser);
      const sems = await api.listSemesters();
      setSemesters(sems);
      const chosen = sems.find((s) => s.isActive) ?? sems[0] ?? null;
      if (chosen) {
        setActiveSemesterId(chosen.id);
        await loadSemesterData(chosen.id);
      }
      pushToast("info", "Loaded UEF Joensuu Demo Data (SuFoBe + Data Science).");
      return true;
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Failed to load demo data");
      return false;
    }
  }, [loadSemesterData, pushToast]);

  const resetDemoMode = useCallback(async () => {
    try {
      await api.demoReset();
      await refreshAll();
      pushToast("success", "UEF Demo Data restored to its original semester state.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Failed to reset demo data");
    }
  }, [pushToast, refreshAll]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setSemesters([]);
      setOverview(null);
      setFeeds([]);
      setNotifications([]);
      setActiveSemesterId(null);
      setSelectedScenarioId(undefined);
    }
  }, []);

  const activeSemester = useMemo(
    () => semesters.find((s) => s.id === activeSemesterId) ?? overview?.semester ?? null,
    [semesters, activeSemesterId, overview],
  );

  const isDemoActive = useMemo(() => {
    if (activeSemester?.isDemo) return true;
    if (user?.isDemo) return true;
    if (overview?.courses.some((c) => c.isDemo)) return true;
    return false;
  }, [activeSemester, overview, user]);

  const value = useMemo<PlannerContextValue>(
    () => ({
      user,
      authLoading,
      dataLoading,
      error,
      semesters,
      activeSemester,
      overview,
      feeds,
      notifications,
      isDemoActive,
      theme,
      toasts,
      toggleTheme,
      pushToast,
      dismissToast,
      refreshAll,
      selectSemester,
      switchScenario,
      activateScenario,
      applyGroupSwap,
      loadDemoMode,
      resetDemoMode,
      logout,
      setUserDirect: setUser,
    }),
    [
      user,
      authLoading,
      dataLoading,
      error,
      semesters,
      activeSemester,
      overview,
      feeds,
      notifications,
      isDemoActive,
      theme,
      toasts,
      toggleTheme,
      pushToast,
      dismissToast,
      refreshAll,
      selectSemester,
      switchScenario,
      activateScenario,
      applyGroupSwap,
      loadDemoMode,
      resetDemoMode,
      logout,
    ],
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext);
  if (!ctx) {
    throw new Error("usePlanner must be used within PlannerProvider");
  }
  return ctx;
}
