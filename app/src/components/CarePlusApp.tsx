"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  ChevronRight,
  Info,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import {
  buildActionPlan,
  COUNTRIES,
  MODEL_METRICS,
  predictBurnout,
  REGIONS,
  scoreEfficiency,
  type Model1Features,
  type RegionRecord,
  type RiskLevel,
} from "@/lib/ml-engine";

type TabId = "radar" | "simulator" | "efficiency";

function statusStyle(level: RiskLevel) {
  if (level === "High Risk") return "bg-red-50 text-red-700";
  if (level === "Watch") return "bg-[#FFF3E6] text-[#B95708]";
  return "bg-emerald-50 text-emerald-700";
}

function statusDot(level: RiskLevel) {
  if (level === "High Risk") return "bg-red-500";
  if (level === "Watch") return "bg-[#D96B0F]";
  return "bg-emerald-500";
}

function efficiencyLabel(score: number): {
  short: string;
  badge: string;
  summary: string;
  badgeClass: string;
} {
  if (score >= 0.4) {
    return {
      short: "Above peers",
      badge: "Stronger than peers",
      summary:
        "Delivers noticeably better care outcomes than expected for its budget, beds, and staffing.",
      badgeClass: "bg-emerald-50 text-emerald-700",
    };
  }
  if (score >= 0.15) {
    return {
      short: "Slightly above peers",
      badge: "Slightly above peers",
      summary:
        "Outperforms peer nations with comparable health spending and clinical staffing.",
      badgeClass: "bg-emerald-50 text-emerald-700",
    };
  }
  if (score > -0.15) {
    return {
      short: "On par with peers",
      badge: "Matches peer average",
      summary:
        "Care delivery closely matches what is expected given its budget, beds, and staffing.",
      badgeClass: "bg-gray-100 text-gray-700",
    };
  }
  if (score > -0.4) {
    return {
      short: "Slightly below peers",
      badge: "Slightly below peers",
      summary:
        "Falls modestly behind what peers achieve with similar funding and clinical resources.",
      badgeClass: "bg-[#FFF3E6] text-[#B95708]",
    };
  }
  return {
    short: "Below peers",
    badge: "Room to improve",
    summary:
      "Underperforms peers with similar budgets and staffing—pointing to workflow or capacity bottlenecks.",
    badgeClass: "bg-red-50 text-red-700",
  };
}

const DEFAULT_NATION = "Nigeria";
const DEFAULT_COUNTRY_ID = COUNTRIES.find((c) => c.name === DEFAULT_NATION)?.id ?? 1;
const DEFAULT_REGION_ID = REGIONS.find((r) => r.country === DEFAULT_NATION)?.id ?? 1;

const NAV_TABS: { id: TabId; label: string; shortLabel: string }[] = [
  { id: "radar", label: "Burnout Forecast", shortLabel: "Forecast" },
  { id: "simulator", label: "Simulator", shortLabel: "Simulator" },
  { id: "efficiency", label: "Efficiency", shortLabel: "Efficiency" },
];

export default function CarePlusApp() {
  const [activeTab, setActiveTab] = useState<TabId>("radar");
  const [selectedNation, setSelectedNation] = useState<string>(DEFAULT_NATION);
  const [radarRiskFilter, setRadarRiskFilter] = useState<"All" | RiskLevel>("All");
  const [showGuideModal, setShowGuideModal] = useState<boolean>(true);
  const effDetailRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowGuideModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Precompute Model 1 & Model 2 outputs across all 212 regions
  const enrichedRegions = useMemo(
    () =>
      REGIONS.map((r) => ({
        ...r,
        pred: predictBurnout(r.m1),
        eff: scoreEfficiency(r.m2),
      })),
    []
  );

  // Country-level population-weighted aggregates
  const enrichedCountries = useMemo(() => {
    return COUNTRIES.map((c) => {
      const cRegs = enrichedRegions.filter((r) => r.countryId === c.id);
      const totPop = cRegs.reduce((acc, r) => acc + r.popThousands, 0) || 1;
      const wAvg = (fn: (r: (typeof cRegs)[number]) => number) =>
        cRegs.reduce((acc, r) => acc + fn(r) * r.popThousands, 0) / totPop;

      return {
        ...c,
        peerScore: Number(wAvg((r) => r.eff.frontierScore).toFixed(2)),
        expectedEd: Number(wAvg((r) => r.eff.expectedEd).toFixed(1)),
        actualEd: Number(wAvg((r) => r.m2.target_ed_4hr_pct).toFixed(1)),
        expectedWait: Number(wAvg((r) => r.eff.expectedWait).toFixed(1)),
        actualWait: Number(wAvg((r) => r.m2.target_elective_wait_weeks).toFixed(1)),
        expectedLos: Number(wAvg((r) => r.eff.expectedLos).toFixed(1)),
        actualLos: Number(wAvg((r) => r.m2.target_avg_length_of_stay_days).toFixed(1)),
        predBurnout: Number(wAvg((r) => r.pred.predictedScore).toFixed(1)),
        regionCount: cRegs.length,
      };
    });
  }, [enrichedRegions]);

  const uniqueNations = useMemo(
    () => Array.from(new Set(COUNTRIES.map((c) => c.name))).sort(),
    []
  );

  const nationSummary = useMemo(
    () => enrichedCountries.find((c) => c.name === selectedNation) ?? enrichedCountries[0],
    [enrichedCountries, selectedNation]
  );

  const nationRegions = useMemo(
    () =>
      enrichedRegions
        .filter((r) => r.country === selectedNation)
        .sort((a, b) => b.pred.predictedScore - a.pred.predictedScore),
    [enrichedRegions, selectedNation]
  );

  const filteredNationRegions = useMemo(() => {
    if (radarRiskFilter === "All") return nationRegions;
    return nationRegions.filter((r) => r.pred.riskLevel === radarRiskFilter);
  }, [nationRegions, radarRiskFilter]);

  const nationHighRiskCount = useMemo(
    () => nationRegions.filter((r) => r.pred.riskLevel === "High Risk").length,
    [nationRegions]
  );

  const nationRiskLevel: RiskLevel =
    nationSummary.predBurnout >= MODEL_METRICS.m1.threshold
      ? "High Risk"
      : nationSummary.predBurnout >= 64.5
        ? "Watch"
        : "Stable";

  // Simulator state
  const [selectedRegionId, setSelectedRegionId] = useState<number>(DEFAULT_REGION_ID);
  const selectedRegion = useMemo(() => {
    return (
      nationRegions.find((r) => r.id === selectedRegionId) ??
      nationRegions[0] ??
      enrichedRegions[0]
    );
  }, [nationRegions, selectedRegionId, enrichedRegions]);

  const [vacDelta, setVacDelta] = useState(0);
  const [edDelta, setEdDelta] = useState(0);
  const [waitDelta, setWaitDelta] = useState(0);
  const [icuDelta, setIcuDelta] = useState(0);

  // Efficiency state
  const [effMode, setEffMode] = useState<"peer" | "naive">("peer");
  const [effIncomeFilter, setEffIncomeFilter] = useState("All");
  const [selectedCountryId, setSelectedCountryId] = useState<number>(DEFAULT_COUNTRY_ID);

  const handleNationChange = (nationName: string) => {
    setSelectedNation(nationName);
    setRadarRiskFilter("All");
    const firstReg = enrichedRegions.find((r) => r.country === nationName);
    if (firstReg) setSelectedRegionId(firstReg.id);
    const cMatch = enrichedCountries.find((c) => c.name === nationName);
    if (cMatch) setSelectedCountryId(cMatch.id);
    setVacDelta(0);
    setEdDelta(0);
    setWaitDelta(0);
    setIcuDelta(0);
  };

  const selectRegionForSim = (region: RegionRecord) => {
    setSelectedNation(region.country);
    setSelectedRegionId(region.id);
    setVacDelta(0);
    setEdDelta(0);
    setWaitDelta(0);
    setIcuDelta(0);
    setActiveTab("simulator");
  };

  const handleSelectEffCountry = (countryId: number) => {
    setSelectedCountryId(countryId);
    if (typeof window !== "undefined" && window.innerWidth < 1024 && effDetailRef.current) {
      effDetailRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  const simFeatures: Model1Features = useMemo(() => {
    const base = selectedRegion.m1;
    const newVac = Math.max(1, Math.min(25, base.prev_vacancy_rate_pct + vacDelta));
    const newEd = Math.max(40, Math.min(98, base.q13_ed_4hr_pct + edDelta));
    const newWait = Math.max(2, Math.min(35, base.q13_elective_wait_weeks + waitDelta));
    const newIcu = Math.max(45, Math.min(98, base.q13_icu_occupancy_pct + icuDelta));

    return {
      ...base,
      prev_vacancy_rate_pct: Number(newVac.toFixed(1)),
      q13_ed_4hr_pct: Number(newEd.toFixed(1)),
      q13_elective_wait_weeks: Number(newWait.toFixed(1)),
      q13_icu_occupancy_pct: Number(newIcu.toFixed(1)),
      yoy_d_ed_4hr_pct: Number((base.yoy_d_ed_4hr_pct + edDelta).toFixed(2)),
      yoy_d_elective_wait_weeks: Number((base.yoy_d_elective_wait_weeks + waitDelta).toFixed(2)),
      yoy_d_icu_occupancy_pct: Number((base.yoy_d_icu_occupancy_pct + icuDelta).toFixed(2)),
    };
  }, [selectedRegion, vacDelta, edDelta, waitDelta, icuDelta]);

  const simPred = useMemo(() => predictBurnout(simFeatures), [simFeatures]);
  const simDeltaPts = Number((simPred.predictedScore - selectedRegion.pred.predictedScore).toFixed(1));
  const actionPlan = useMemo(() => buildActionPlan(simFeatures, simPred), [simFeatures, simPred]);

  const filteredCountries = useMemo(
    () =>
      enrichedCountries
        .filter((c) => (effIncomeFilter === "All" ? true : c.incomeGroup === effIncomeFilter))
        .sort((a, b) =>
          effMode === "peer" ? b.peerScore - a.peerScore : b.naiveEfficiency - a.naiveEfficiency
        ),
    [enrichedCountries, effIncomeFilter, effMode]
  );

  const selectedCountry = useMemo(
    () => enrichedCountries.find((c) => c.id === selectedCountryId) ?? enrichedCountries[0],
    [enrichedCountries, selectedCountryId]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111827]">
      {/* Responsive Top Bar */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-gray-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-[#D96B0F] flex items-center justify-center text-white">
              <Activity className="w-4 h-4" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-gray-900 whitespace-nowrap">
              Care Plus <span className="text-[#D96B0F]">AI</span>
            </span>
          </div>

          {/* Center Tabs (Tablet & Desktop >= 768px) */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1 text-sm">
            {NAV_TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#FFF3E6] text-[#B95708]"
                      : "text-gray-500 hover:text-gray-900 hover:bg-gray-100/70"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          {/* Single-Nation Picker + Info Modal Trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <select
              aria-label="Select nation"
              value={selectedNation}
              onChange={(e) => handleNationChange(e.target.value)}
              className="text-xs sm:text-sm font-medium text-gray-900 bg-white border border-gray-200 hover:border-gray-300 rounded-lg px-2.5 sm:px-3 py-1.5 max-w-[138px] sm:max-w-[190px] truncate focus:outline-none focus:border-[#D96B0F] cursor-pointer"
            >
              {uniqueNations.map((nation) => (
                <option key={nation} value={nation}>
                  {nation}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowGuideModal(true)}
              aria-label="About prototype vs production"
              className="inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
            >
              <Info className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">About</span>
            </button>
          </div>
        </div>

        {/* Mobile & Compact Tablet Tab Bar (< 768px) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-gray-100 bg-white px-3 py-2"
        >
          <div className="grid grid-cols-3 gap-1 max-w-5xl mx-auto">
            {NAV_TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`py-2 px-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer text-center truncate ${
                    active
                      ? "bg-[#FFF3E6] text-[#B95708]"
                      : "text-gray-500 hover:text-gray-900 hover:bg-gray-100/70"
                  }`}
                >
                  <span className="sm:hidden">{t.shortLabel}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Welcome Modal: Target Users + Production vs. Prototype */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-3 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowGuideModal(false)}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 pr-8">
              <div className="w-8 h-8 rounded-lg bg-[#D96B0F] flex items-center justify-center text-white shrink-0">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-gray-900">
                  Welcome to Care Plus AI
                </h2>
                <p className="text-xs text-gray-500">
                  10Alytics Hackathon 2026 · Team The Aces
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-gray-600 leading-relaxed">
              <div className="p-3 rounded-xl bg-[#FFF8F1] border border-[#F5DEC6]">
                <div className="font-semibold text-[#9A4707] mb-0.5">Who This Is Built For</div>
                <p>
                  <strong>Regional Health Operations &amp; Workforce Managers</strong>,{" "}
                  <strong>Hospital Capacity Planners</strong>, and{" "}
                  <strong>Ministry of Health Policy &amp; Procurement Officers</strong>.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <div className="font-semibold text-gray-900 mb-0.5">
                  In Production (Real-World Deployment)
                </div>
                <p>
                  Connects directly to live national/regional hospital databases (HR vacancies,
                  emergency wait logs, ICU occupancy, surgical waitlists) to calculate burnout
                  forecasts and efficiency scores in real time and send early alerts 3&ndash;9
                  months before annual surveys.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <div className="font-semibold text-gray-900 mb-0.5">
                  In This Hackathon Prototype
                </div>
                <p>
                  Uses the competition&rsquo;s 2018&ndash;2024 synthetic dataset (32 nations, 212
                  regions). Both tuned ML models run <strong>live in real time</strong>&mdash;pick
                  any nation or adjust sliders in the Simulator to see instant model predictions.
                </p>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                onClick={() => setShowGuideModal(false)}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg bg-[#D96B0F] hover:bg-[#B95708] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Explore Care Plus AI
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6 sm:space-y-8">
        {/* ==================== TAB 1: BURNOUT FORECAST ==================== */}
        {activeTab === "radar" && (
          <>
            {/* Minimal Title Row */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#D96B0F]">
                  Early-Warning Burnout Forecast
                </p>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 mt-1">
                  {selectedNation}
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  {nationSummary.incomeGroup} · {nationSummary.whoRegion} ·{" "}
                  {nationSummary.regionCount} health regions
                </p>
              </div>
              <button
                onClick={() => setActiveTab("simulator")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-lg bg-[#D96B0F] hover:bg-[#B95708] text-white text-sm font-medium transition-colors cursor-pointer shrink-0"
              >
                Open Simulator
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Minimal Stat Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <div className="bg-white rounded-xl border border-gray-200/80 p-4 sm:p-5">
                <div className="text-xs text-gray-500">Forecasted Year-End Burnout</div>
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <span className="text-2xl sm:text-3xl font-semibold tracking-tight">
                    {nationSummary.predBurnout.toFixed(1)}
                  </span>
                  <span className="text-xs text-gray-400">/ 100</span>
                  <span
                    className={`ml-auto inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusStyle(
                      nationRiskLevel
                    )}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusDot(nationRiskLevel)}`} />
                    {nationRiskLevel}
                  </span>
                </div>
                <div className="text-xs text-gray-400 mt-2">
                  {nationHighRiskCount} of {nationSummary.regionCount} regions above alert line
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-200/80 p-4 sm:p-5">
                <div className="text-xs text-gray-500">Unfilled Clinical Jobs</div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-semibold tracking-tight">
                    {nationSummary.vacancy2024.toFixed(1)}%
                  </span>
                </div>
                <div className="text-xs text-gray-400 mt-2">
                  Primary driver of regional staff fatigue
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-200/80 p-4 sm:p-5">
                <div className="text-xs text-gray-500">Routine Surgery Backlog</div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-semibold tracking-tight">
                    {nationSummary.wait2024Wks.toFixed(1)}
                  </span>
                  <span className="text-sm text-gray-400">wks</span>
                </div>
                <div className="text-xs text-gray-400 mt-2">
                  {nationSummary.waitReversedPct.toFixed(0)}% of pandemic surge cleared
                </div>
              </div>
            </div>

            {/* Regional Breakdown: Card View on Mobile, Table on Tablet & Desktop */}
            <section className="bg-white rounded-xl border border-gray-200/80 overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                <h2 className="text-sm font-semibold text-gray-900">
                  Regions in {selectedNation}
                </h2>
                <div className="flex flex-wrap items-center gap-1 text-xs">
                  {(["All", "High Risk", "Watch", "Stable"] as const).map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => setRadarRiskFilter(lvl)}
                      className={`px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md font-medium transition-colors cursor-pointer ${
                        radarRiskFilter === lvl
                          ? "bg-gray-900 text-white"
                          : "text-gray-500 hover:bg-gray-100"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Card List (< 768px) */}
              <div className="md:hidden divide-y divide-gray-100">
                {filteredNationRegions.map((r) => (
                  <div key={r.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-gray-900 truncate">{r.name}</div>
                        <div className="text-xs text-gray-400">{r.areaType}</div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${statusStyle(
                          r.pred.riskLevel
                        )}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusDot(r.pred.riskLevel)}`}
                        />
                        {r.pred.riskLevel}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-gray-50/80 p-2.5 text-xs">
                      <div>
                        <div className="text-[11px] text-gray-400">Unfilled Jobs</div>
                        <div className="font-medium text-gray-800 mt-0.5">
                          {r.m1.prev_vacancy_rate_pct.toFixed(1)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-400">ED On Time</div>
                        <div className="font-medium text-gray-800 mt-0.5">
                          {r.m1.q13_ed_4hr_pct.toFixed(1)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-400">Surgery Wait</div>
                        <div className="font-medium text-gray-800 mt-0.5">
                          {r.m1.q13_elective_wait_weeks.toFixed(1)} wks
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <div className="text-xs text-gray-500">
                        Burnout Forecast:{" "}
                        <span className="text-sm font-semibold text-gray-900">
                          {r.pred.predictedScore.toFixed(1)}
                        </span>
                        <span className="text-gray-400"> / 100</span>
                      </div>
                      <button
                        onClick={() => selectRegionForSim(r)}
                        className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-[#FFF3E6] text-xs font-medium text-[#B95708] hover:bg-[#FDE6CC] cursor-pointer"
                      >
                        Simulate
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {filteredNationRegions.length === 0 && (
                  <div className="py-10 px-4 text-center text-sm text-gray-400">
                    No regions in {selectedNation} match &ldquo;{radarRiskFilter}&rdquo;.
                  </div>
                )}
              </div>

              {/* Tablet & Desktop Table (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-gray-400 border-b border-gray-100">
                    <tr>
                      <th className="py-3 px-4 lg:px-5 font-medium">Region</th>
                      <th className="py-3 px-3 lg:px-4 font-medium whitespace-nowrap">
                        Unfilled Jobs
                      </th>
                      <th className="py-3 px-3 lg:px-4 font-medium whitespace-nowrap">
                        Emergency On Time
                      </th>
                      <th className="py-3 px-3 lg:px-4 font-medium whitespace-nowrap">
                        Surgery Wait
                      </th>
                      <th className="py-3 px-3 lg:px-4 font-medium whitespace-nowrap">
                        Burnout Forecast
                      </th>
                      <th className="py-3 px-3 lg:px-4 font-medium">Status</th>
                      <th className="py-3 px-4 lg:px-5 font-medium text-right" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredNationRegions.map((r) => (
                      <tr key={r.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3.5 px-4 lg:px-5 font-medium text-gray-900">
                          {r.name}
                          <span className="ml-2 text-xs font-normal text-gray-400">
                            {r.areaType}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 lg:px-4 text-gray-600 whitespace-nowrap">
                          {r.m1.prev_vacancy_rate_pct.toFixed(1)}%
                        </td>
                        <td className="py-3.5 px-3 lg:px-4 text-gray-600 whitespace-nowrap">
                          {r.m1.q13_ed_4hr_pct.toFixed(1)}%
                        </td>
                        <td className="py-3.5 px-3 lg:px-4 text-gray-600 whitespace-nowrap">
                          {r.m1.q13_elective_wait_weeks.toFixed(1)} wks
                        </td>
                        <td className="py-3.5 px-3 lg:px-4 font-semibold text-gray-900 whitespace-nowrap">
                          {r.pred.predictedScore.toFixed(1)}
                        </td>
                        <td className="py-3.5 px-3 lg:px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusStyle(
                              r.pred.riskLevel
                            )}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${statusDot(r.pred.riskLevel)}`}
                            />
                            {r.pred.riskLevel}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 lg:px-5 text-right whitespace-nowrap">
                          <button
                            onClick={() => selectRegionForSim(r)}
                            className="inline-flex items-center gap-0.5 text-xs font-medium text-[#D96B0F] hover:text-[#B95708] cursor-pointer"
                          >
                            Simulate
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredNationRegions.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-gray-400">
                          No regions in {selectedNation} match &ldquo;{radarRiskFilter}&rdquo;.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* ==================== TAB 2: ACTION SIMULATOR ==================== */}
        {activeTab === "simulator" && (
          <>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#D96B0F]">
                  What-If Burnout Simulator
                </p>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-gray-900 mt-1">
                  {selectedRegion.name}
                </h1>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full md:w-auto">
                <select
                  aria-label="Select region"
                  value={selectedRegion.id}
                  onChange={(e) => {
                    const next = nationRegions.find((r) => r.id === Number(e.target.value));
                    if (next) selectRegionForSim(next);
                  }}
                  className="w-full sm:w-auto min-w-0 text-sm font-medium bg-white border border-gray-200 rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:border-[#D96B0F] cursor-pointer"
                >
                  {nationRegions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.pred.predictedScore.toFixed(1)})
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setVacDelta(-4);
                      setEdDelta(6);
                      setWaitDelta(-3);
                      setIcuDelta(-2);
                    }}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium bg-[#FFF3E6] text-[#B95708] hover:bg-[#FDE6CC] cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Recovery Preset
                  </button>
                  <button
                    onClick={() => {
                      setVacDelta(0);
                      setEdDelta(0);
                      setWaitDelta(0);
                      setIcuDelta(0);
                    }}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-medium text-gray-500 border border-gray-200 sm:border-transparent hover:bg-gray-100 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
              {/* Sliders */}
              <section className="lg:col-span-6 bg-white rounded-xl border border-gray-200/80 p-4 sm:p-6 space-y-5 sm:space-y-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-gray-900">Operational Inputs</h2>
                  {/* Live compact preview on Mobile & Portrait Tablet (< 1024px) */}
                  <div className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium bg-gray-50 border border-gray-200/80 rounded-full px-2.5 py-1">
                    <span className={`w-1.5 h-1.5 rounded-full ${statusDot(simPred.riskLevel)}`} />
                    <span className="text-gray-900 font-semibold">
                      {simPred.predictedScore.toFixed(1)}
                    </span>
                    {simDeltaPts !== 0 && (
                      <span
                        className={simDeltaPts < 0 ? "text-emerald-600" : "text-red-600"}
                      >
                        ({simDeltaPts > 0 ? `+${simDeltaPts}` : simDeltaPts})
                      </span>
                    )}
                  </div>
                </div>

                {[
                  {
                    label: "Unfilled Clinical Jobs",
                    val: `${simFeatures.prev_vacancy_rate_pct.toFixed(1)}%`,
                    delta: vacDelta,
                    unit: "pp",
                    goodWhenLower: true,
                    min: -8,
                    max: 6,
                    onChange: setVacDelta,
                  },
                  {
                    label: "Emergency Seen Within 4 Hours",
                    val: `${simFeatures.q13_ed_4hr_pct.toFixed(1)}%`,
                    delta: edDelta,
                    unit: "pp",
                    goodWhenLower: false,
                    min: -10,
                    max: 15,
                    onChange: setEdDelta,
                  },
                  {
                    label: "Routine Surgery Wait Time",
                    val: `${simFeatures.q13_elective_wait_weeks.toFixed(1)} wks`,
                    delta: waitDelta,
                    unit: "wks",
                    goodWhenLower: true,
                    min: -8,
                    max: 8,
                    onChange: setWaitDelta,
                  },
                  {
                    label: "ICU Bed Occupancy",
                    val: `${simFeatures.q13_icu_occupancy_pct.toFixed(1)}%`,
                    delta: icuDelta,
                    unit: "pp",
                    goodWhenLower: true,
                    min: -12,
                    max: 10,
                    onChange: setIcuDelta,
                  },
                ].map((s) => {
                  const improved = s.goodWhenLower ? s.delta < 0 : s.delta > 0;
                  return (
                    <div key={s.label} className="space-y-1.5 sm:space-y-2">
                      <div className="flex flex-wrap justify-between items-baseline gap-x-2 gap-y-0.5 text-sm">
                        <span className="text-gray-700">{s.label}</span>
                        <span className="font-semibold text-gray-900 whitespace-nowrap">
                          {s.val}
                          {s.delta !== 0 && (
                            <span
                              className={`ml-1.5 text-xs font-medium ${
                                improved ? "text-emerald-600" : "text-red-600"
                              }`}
                            >
                              ({s.delta > 0 ? `+${s.delta}` : s.delta} {s.unit})
                            </span>
                          )}
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label={s.label}
                        min={s.min}
                        max={s.max}
                        step={0.5}
                        value={s.delta}
                        onChange={(e) => s.onChange(Number(e.target.value))}
                        className="w-full cursor-pointer touch-pan-y"
                      />
                    </div>
                  );
                })}
              </section>

              {/* Forecast & Priorities */}
              <section className="lg:col-span-6 space-y-4 sm:space-y-5">
                <div className="bg-white rounded-xl border border-gray-200/80 p-4 sm:p-6">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-gray-500">Forecasted Year-End Burnout</div>
                      <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                        <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900">
                          {simPred.predictedScore.toFixed(1)}
                        </span>
                        <span className="text-sm text-gray-400">/ 100</span>
                        {simDeltaPts !== 0 && (
                          <span
                            className={`text-sm font-medium ${
                              simDeltaPts < 0 ? "text-emerald-600" : "text-red-600"
                            }`}
                          >
                            {simDeltaPts > 0 ? `+${simDeltaPts}` : simDeltaPts} pts
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${statusStyle(
                        simPred.riskLevel
                      )}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusDot(simPred.riskLevel)}`} />
                      {simPred.riskLevel}
                    </span>
                  </div>

                  <div className="mt-4 sm:mt-5 h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${statusDot(
                        simPred.riskLevel
                      )}`}
                      style={{ width: `${Math.min(100, Math.max(4, simPred.predictedScore))}%` }}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-gray-400">
                    <span>Baseline: {selectedRegion.pred.predictedScore.toFixed(1)}</span>
                    <span>High-risk probability: {simPred.alertProbability}%</span>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-gray-200/80 p-4 sm:p-6 space-y-3.5">
                  <h2 className="text-sm font-semibold text-gray-900">Recommended Next Steps</h2>
                  {actionPlan.map((act, idx) => (
                    <div
                      key={idx}
                      className="pt-3 first:pt-0 border-t first:border-t-0 border-gray-100"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-gray-900">{act.title}</span>
                        <span className="text-[11px] font-medium text-[#B95708] shrink-0">
                          {act.priority}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1 leading-relaxed">{act.detail}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}

        {/* ==================== TAB 3: RESOURCE EFFICIENCY ==================== */}
        {activeTab === "efficiency" && (
          <>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#D96B0F]">
                  Peer-Adjusted Benchmark
                </p>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-gray-900 mt-1">
                  Resource Efficiency Across 32 Nations
                </h1>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 w-full md:w-auto">
                <div className="grid grid-cols-2 sm:flex rounded-lg bg-gray-100 p-0.5 text-xs font-medium">
                  <button
                    onClick={() => setEffMode("peer")}
                    className={`px-3 py-2 sm:py-1.5 rounded-md transition-colors cursor-pointer text-center ${
                      effMode === "peer"
                        ? "bg-white text-gray-900 shadow-2xs"
                        : "text-gray-500 hover:text-gray-900"
                    }`}
                  >
                    Fair Peer Score
                  </button>
                  <button
                    onClick={() => setEffMode("naive")}
                    className={`px-3 py-2 sm:py-1.5 rounded-md transition-colors cursor-pointer text-center ${
                      effMode === "naive"
                        ? "bg-white text-gray-900 shadow-2xs"
                        : "text-gray-500 hover:text-gray-900"
                    }`}
                  >
                    Simple Cost Ratio
                  </button>
                </div>

                <select
                  aria-label="Filter income group"
                  value={effIncomeFilter}
                  onChange={(e) => setEffIncomeFilter(e.target.value)}
                  className="w-full sm:w-auto text-xs font-medium bg-white border border-gray-200 rounded-lg px-3 py-2 sm:px-2.5 sm:py-1.5 focus:outline-none focus:border-[#D96B0F] cursor-pointer"
                >
                  <option value="All">All Income Tiers</option>
                  <option value="High income">High Income</option>
                  <option value="Upper middle income">Upper Middle</option>
                  <option value="Lower middle income">Lower Middle</option>
                  <option value="Low income">Low Income</option>
                </select>
              </div>
            </div>

            {effMode === "peer" ? (
              <p className="text-xs text-gray-500 leading-relaxed">
                <strong>How to read the score:</strong>{" "}
                <span className="text-gray-800 font-medium">0.0</span> means a nation matches peers
                with similar budgets and staffing ·{" "}
                <span className="text-emerald-700 font-medium">Positive (+)</span> means stronger
                care outcomes than expected ·{" "}
                <span className="text-[#B95708] font-medium">Negative (&minus;)</span> means room
                to improve efficiency.
              </p>
            ) : (
              <p className="text-xs text-[#9A4707] bg-[#FFF8F1] border border-[#F5DEC6] rounded-xl px-4 py-3 leading-relaxed">
                <strong>Why simple cost ratios mislead:</strong> Dividing emergency performance by
                spending ranks low-income nations artificially high because budgets differ by over
                400&times; ($29 to $12,862/person). Switch to <strong>Fair Peer Score</strong> to
                compare nations with similar budgets, beds, and staffing.
              </p>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
              {/* Selected Country Detail Card: Shown FIRST on Mobile/Tablet, RIGHT on Desktop */}
              <section
                ref={effDetailRef}
                className="order-1 lg:order-2 lg:col-span-5 bg-white rounded-xl border border-gray-200/80 p-4 sm:p-6 space-y-4 sm:space-y-5 self-start scroll-mt-28"
              >
                {(() => {
                  const selMeta = efficiencyLabel(selectedCountry.peerScore);
                  return (
                    <>
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <h2 className="text-lg font-semibold text-gray-900 truncate">
                            {selectedCountry.name}
                          </h2>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {selectedCountry.incomeGroup} · $
                            {selectedCountry.spend2024.toLocaleString()}/person
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${selMeta.badgeClass}`}
                        >
                          {selMeta.badge}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-lg bg-gray-50 border border-gray-100">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs text-gray-500">Peer Efficiency Score</span>
                          <span className="text-lg font-semibold text-gray-900">
                            {selectedCountry.peerScore > 0 ? "+" : ""}
                            {selectedCountry.peerScore.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                          {selMeta.summary}
                        </p>
                      </div>
                    </>
                  );
                })()}

                <div className="divide-y divide-gray-100 text-sm">
                  <div className="py-3 flex justify-between gap-3">
                    <div>
                      <div className="text-gray-800">Emergency Care (4-Hr)</div>
                      <div className="text-xs text-gray-400">
                        Expected: {selectedCountry.expectedEd}%
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold">{selectedCountry.actualEd}%</div>
                      <div
                        className={`text-xs ${
                          selectedCountry.actualEd >= selectedCountry.expectedEd
                            ? "text-emerald-600"
                            : "text-[#B95708]"
                        }`}
                      >
                        {selectedCountry.actualEd >= selectedCountry.expectedEd ? "+" : ""}
                        {(selectedCountry.actualEd - selectedCountry.expectedEd).toFixed(1)} pp
                      </div>
                    </div>
                  </div>

                  <div className="py-3 flex justify-between gap-3">
                    <div>
                      <div className="text-gray-800">Routine Surgery Wait</div>
                      <div className="text-xs text-gray-400">
                        Expected: {selectedCountry.expectedWait} wks
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold">{selectedCountry.actualWait} wks</div>
                      <div
                        className={`text-xs ${
                          selectedCountry.actualWait <= selectedCountry.expectedWait
                            ? "text-emerald-600"
                            : "text-[#B95708]"
                        }`}
                      >
                        {selectedCountry.actualWait <= selectedCountry.expectedWait
                          ? `${(selectedCountry.expectedWait - selectedCountry.actualWait).toFixed(1)} wks faster`
                          : `${(selectedCountry.actualWait - selectedCountry.expectedWait).toFixed(1)} wks slower`}
                      </div>
                    </div>
                  </div>

                  <div className="py-3 flex justify-between gap-3">
                    <div>
                      <div className="text-gray-800">Average Hospital Stay</div>
                      <div className="text-xs text-gray-400">
                        Expected: {selectedCountry.expectedLos} days
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold">{selectedCountry.actualLos} days</div>
                      <div
                        className={`text-xs ${
                          selectedCountry.actualLos <= selectedCountry.expectedLos
                            ? "text-emerald-600"
                            : "text-[#B95708]"
                        }`}
                      >
                        {selectedCountry.actualLos <= selectedCountry.expectedLos
                          ? `${(selectedCountry.expectedLos - selectedCountry.actualLos).toFixed(1)}d shorter`
                          : `${(selectedCountry.actualLos - selectedCountry.expectedLos).toFixed(1)}d longer`}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* 32-Nation Ranking List */}
              <section className="order-2 lg:order-1 lg:col-span-7 bg-white rounded-xl border border-gray-200/80 p-3.5 sm:p-5">
                <div className="lg:hidden px-1 pb-2.5 text-xs text-gray-400">
                  Tap any nation below to inspect its peer breakdown above
                </div>
                <div className="space-y-1.5 max-h-[420px] sm:max-h-[480px] overflow-y-auto pr-1">
                  {filteredCountries.map((c) => {
                    const isSel = c.id === selectedCountry.id;
                    const val = effMode === "peer" ? c.peerScore : c.naiveEfficiency;
                    const barPct =
                      effMode === "peer"
                        ? Math.min(100, Math.abs(val) * 75)
                        : Math.min(100, (Math.log1p(val) / Math.log1p(2100)) * 100);
                    const pos = effMode === "peer" ? val >= 0 : true;
                    const meta = efficiencyLabel(c.peerScore);

                    return (
                      <button
                        key={c.id}
                        onClick={() => handleSelectEffCountry(c.id)}
                        className={`w-full text-left px-3 sm:px-3.5 py-2.5 rounded-lg transition-colors cursor-pointer ${
                          isSel ? "bg-[#FFF8F1] ring-1 ring-[#D96B0F]/40" : "hover:bg-gray-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                          <span className="font-medium text-gray-900 truncate min-w-0">
                            {c.name}
                          </span>
                          <span
                            className={`text-xs font-medium shrink-0 whitespace-nowrap ${
                              effMode === "peer"
                                ? pos
                                  ? "text-emerald-700"
                                  : "text-[#B95708]"
                                : "text-gray-600"
                            }`}
                          >
                            {effMode === "peer"
                              ? `${meta.short} (${val > 0 ? "+" : ""}${val.toFixed(2)})`
                              : `${val.toFixed(1)} ED% / $1k`}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              effMode === "peer"
                                ? pos
                                  ? "bg-emerald-500"
                                  : "bg-[#D96B0F]"
                                : "bg-gray-400"
                            }`}
                            style={{ width: `${Math.max(4, barPct)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </>
        )}
      </main>

      {/* Quiet Responsive Footer */}
      <footer className="border-t border-gray-200/70 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-2 text-center sm:text-left text-xs text-gray-400">
          <span>
            Simulated challenge dataset · Supplies &amp; waste are not directly measured.
          </span>
          <span>
            Care Plus AI · Tuned GBDT &amp; Ridge (AUC {MODEL_METRICS.m1.auc.toFixed(2)})
          </span>
        </div>
      </footer>
    </div>
  );
}
