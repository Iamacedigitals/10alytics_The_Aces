import model1Raw from "@/data/model1_burnout.json";
import model2Raw from "@/data/model2_efficiency.json";
import regionsDataRaw from "@/data/regions_data.json";

export interface Model1Features {
  prev_burnout_index: number;
  prev_vacancy_rate_pct: number;
  q13_ed_4hr_pct: number;
  q13_elective_wait_weeks: number;
  q13_icu_occupancy_pct: number;
  q13_respiratory_illness_pct: number;
  q13_excess_mortality_per_100k: number;
  yoy_d_ed_4hr_pct: number;
  yoy_d_elective_wait_weeks: number;
  yoy_d_icu_occupancy_pct: number;
  yoy_d_respiratory_illness_pct: number;
}

export interface Model2Inputs {
  health_spend_per_capita_usd: number;
  beds_per_1000: number;
  doctors_per_1000: number;
  nurses_per_1000: number;
  income_group: string;
  target_ed_4hr_pct: number;
  target_elective_wait_weeks: number;
  target_avg_length_of_stay_days: number;
}

export interface RegionRecord {
  id: number;
  code: string;
  name: string;
  countryId: number;
  country: string;
  iso3: string;
  incomeGroup: string;
  whoRegion: string;
  areaType: string;
  popThousands: number;
  strain2024: number;
  m1: Model1Features;
  actualBurnout2024: number;
  actualVacancy2024: number;
  m2: Model2Inputs;
}

export interface CountrySummary {
  id: number;
  iso3: string;
  name: string;
  incomeGroup: string;
  whoRegion: string;
  isEu: boolean;
  popMillions: number;
  spend2024: number;
  icuLatest: number;
  edGapPp: number;
  wait2024Wks: number;
  waitReversedPct: number;
  vacancy2024: number;
  burnout2024: number;
  strain2024: number;
  naiveEfficiency: number;
}

interface TreeNode {
  leaf: boolean;
  val?: number;
  feat?: number;
  thr?: number;
  left?: TreeNode;
  right?: TreeNode;
}

interface GbdtModel {
  type: "gbdt";
  init_val: number;
  learning_rate: number;
  trees: TreeNode[];
}

interface RidgeModel {
  type: "ridge";
  degree: number;
  means: number[];
  stds: number[];
  beta: number[];
}

interface BlendModel {
  type: "blend";
  w1: number;
  m1: AnyRegModel;
  m2: AnyRegModel;
}

type AnyRegModel = GbdtModel | RidgeModel | BlendModel;

interface LogisticModel {
  type: "logistic";
  means: number[];
  stds: number[];
  weights: number[];
}

interface Model1Artifact {
  feature_names: (keyof Model1Features)[];
  regressor: AnyRegModel;
  classifier_l2_logistic: LogisticModel;
  reg_alert_threshold: number;
  regressor_cv_metrics: { r2: number; rmse: number; mae: number };
  reg_alert_cv_metrics: { auc: number; acc: number; f1: number; prec: number; rec: number };
}

interface Model2Submodel {
  model: AnyRegModel;
  use_log_spend: boolean;
  winner_family: string;
  cv_metrics: { r2: number; rmse: number; mae: number };
}

interface Model2Artifact {
  income_levels: string[];
  submodels: {
    ed_4hr_pct: Model2Submodel;
    elective_wait_weeks: Model2Submodel;
    avg_length_of_stay_days: Model2Submodel;
  };
  residual_standardization: {
    ed: [number, number];
    wait: [number, number];
    los: [number, number];
  };
}

const model1 = model1Raw as unknown as Model1Artifact;
const model2 = model2Raw as unknown as Model2Artifact;
const dataset = regionsDataRaw as unknown as {
  regions: RegionRecord[];
  countries: CountrySummary[];
};

function predictTreeRow(node: TreeNode, row: number[]): number {
  let cur = node;
  while (!cur.leaf) {
    cur = row[cur.feat!] <= cur.thr! ? cur.left! : cur.right!;
  }
  return cur.val!;
}

function predictRegRow(model: AnyRegModel, row: number[]): number {
  if (model.type === "gbdt") {
    let sum = model.init_val;
    for (let i = 0; i < model.trees.length; i++) {
      sum += model.learning_rate * predictTreeRow(model.trees[i], row);
    }
    return sum;
  }
  if (model.type === "ridge") {
    const scaled = row.map((v, j) => (v - model.means[j]) / model.stds[j]);
    let feats = scaled;
    if (model.degree === 2) {
      const poly = [...scaled];
      for (let i = 0; i < scaled.length; i++) {
        for (let j = i; j < scaled.length; j++) {
          poly.push(scaled[i] * scaled[j]);
        }
      }
      feats = poly;
    }
    let out = model.beta[0];
    for (let j = 0; j < feats.length; j++) {
      out += model.beta[j + 1] * feats[j];
    }
    return out;
  }
  if (model.type === "blend") {
    return model.w1 * predictRegRow(model.m1, row) + (1 - model.w1) * predictRegRow(model.m2, row);
  }
  throw new Error("Unsupported model type");
}

function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

function predictLogisticRow(model: LogisticModel, row: number[]): number {
  let z = model.weights[0];
  for (let j = 0; j < row.length; j++) {
    const s = (row[j] - model.means[j]) / model.stds[j];
    z += model.weights[j + 1] * s;
  }
  return sigmoid(z);
}

export type RiskLevel = "High Risk" | "Watch" | "Stable";

export interface BurnoutPrediction {
  predictedScore: number;
  alertProbability: number;
  isHighRisk: boolean;
  riskLevel: RiskLevel;
}

export function predictBurnout(features: Model1Features): BurnoutPrediction {
  const row = model1.feature_names.map((k) => Number(features[k]));
  const rawScore = predictRegRow(model1.regressor, row);
  const clamped = Math.max(0, Math.min(100, rawScore));
  const prob = predictLogisticRow(model1.classifier_l2_logistic, row);
  const isHighRisk = clamped >= model1.reg_alert_threshold;
  const riskLevel: RiskLevel = isHighRisk
    ? "High Risk"
    : clamped >= 64.5
      ? "Watch"
      : "Stable";

  return {
    predictedScore: Number(clamped.toFixed(1)),
    alertProbability: Number((prob * 100).toFixed(0)),
    isHighRisk,
    riskLevel,
  };
}

export interface EfficiencyResult {
  expectedEd: number;
  expectedWait: number;
  expectedLos: number;
  edGapPp: number;
  waitGainWks: number;
  losGainDays: number;
  frontierScore: number;
  tier: "Outperforming Peers" | "On Par with Peers" | "Trailing Peers";
}

export function scoreEfficiency(inputs: Model2Inputs): EfficiencyResult {
  const oh = model2.income_levels.map((lvl) => (inputs.income_group === lvl ? 1 : 0));
  const xRaw = [
    inputs.health_spend_per_capita_usd,
    inputs.beds_per_1000,
    inputs.doctors_per_1000,
    inputs.nurses_per_1000,
    ...oh,
  ];
  const xLog = [
    Math.log1p(inputs.health_spend_per_capita_usd),
    inputs.beds_per_1000,
    inputs.doctors_per_1000,
    inputs.nurses_per_1000,
    ...oh,
  ];

  const expEd = predictRegRow(
    model2.submodels.ed_4hr_pct.model,
    model2.submodels.ed_4hr_pct.use_log_spend ? xLog : xRaw
  );
  const expWait = predictRegRow(
    model2.submodels.elective_wait_weeks.model,
    model2.submodels.elective_wait_weeks.use_log_spend ? xLog : xRaw
  );
  const expLos = predictRegRow(
    model2.submodels.avg_length_of_stay_days.model,
    model2.submodels.avg_length_of_stay_days.use_log_spend ? xLog : xRaw
  );

  const edRes = inputs.target_ed_4hr_pct - expEd;
  const waitRes = expWait - inputs.target_elective_wait_weeks;
  const losRes = expLos - inputs.target_avg_length_of_stay_days;

  const rs = model2.residual_standardization;
  const score =
    ((edRes - rs.ed[0]) / rs.ed[1] +
      (waitRes - rs.wait[0]) / rs.wait[1] +
      (losRes - rs.los[0]) / rs.los[1]) /
    3;

  const tier: EfficiencyResult["tier"] =
    score >= 0.25 ? "Outperforming Peers" : score <= -0.25 ? "Trailing Peers" : "On Par with Peers";

  return {
    expectedEd: Number(expEd.toFixed(1)),
    expectedWait: Number(expWait.toFixed(1)),
    expectedLos: Number(expLos.toFixed(1)),
    edGapPp: Number(edRes.toFixed(1)),
    waitGainWks: Number(waitRes.toFixed(1)),
    losGainDays: Number(losRes.toFixed(1)),
    frontierScore: Number(score.toFixed(2)),
    tier,
  };
}

export interface ActionItem {
  priority: "Immediate" | "Short-Term" | "Monitor";
  title: string;
  detail: string;
}

export function buildActionPlan(features: Model1Features, prediction: BurnoutPrediction): ActionItem[] {
  const actions: ActionItem[] = [];

  if (features.prev_vacancy_rate_pct >= 10) {
    actions.push({
      priority: "Immediate",
      title: "Close Unfilled Clinical Posts First",
      detail: `Vacancies (${features.prev_vacancy_rate_pct.toFixed(1)}%) are the single strongest driver of staff fatigue. Prioritise retention incentives and targeted shift relief before adding physical beds.`,
    });
  }
  if (features.q13_ed_4hr_pct < 78) {
    actions.push({
      priority: "Immediate",
      title: "Relieve Emergency Room Bottlenecks",
      detail: `Only ${features.q13_ed_4hr_pct.toFixed(1)}% of emergency patients are seen within 4 hours (vs. 95% target). Streamlining triage and discharge flow directly eases frontline pressure.`,
    });
  }
  if (features.q13_elective_wait_weeks >= 12) {
    actions.push({
      priority: "Short-Term",
      title: "Protect Dedicated Routine Surgery Capacity",
      detail: `Median surgery waits stand at ${features.q13_elective_wait_weeks.toFixed(1)} weeks. Ring-fencing elective surgical slots prevents backlogs from spilling into emergency rooms and inflating consumable waste.`,
    });
  }
  if (features.q13_icu_occupancy_pct >= 80) {
    actions.push({
      priority: "Short-Term",
      title: "Maintain ICU Surge & Supply Buffers",
      detail: `ICU occupancy (${features.q13_icu_occupancy_pct.toFixed(1)}%) is close to the 85% high-strain ceiling. Pre-position critical consumables and cross-trained step-down staff ahead of winter demand.`,
    });
  }
  if (actions.length === 0) {
    actions.push({
      priority: "Monitor",
      title: "Maintain Quarterly Early-Warning Check-Ins",
      detail: `Operational pressure is currently balanced (forecasted burnout ${prediction.predictedScore}/100). Continue quarterly tracking of vacancies and emergency waits to catch early drift.`,
    });
  }
  return actions.slice(0, 3);
}

export const REGIONS = dataset.regions;
export const COUNTRIES = dataset.countries;
export const MODEL_METRICS = {
  m1: {
    r2: model1.regressor_cv_metrics.r2,
    mae: model1.regressor_cv_metrics.mae,
    auc: model1.reg_alert_cv_metrics.auc,
    acc: model1.reg_alert_cv_metrics.acc,
    threshold: model1.reg_alert_threshold,
  },
  m2: {
    edR2: model2.submodels.ed_4hr_pct.cv_metrics.r2,
    waitR2: model2.submodels.elective_wait_weeks.cv_metrics.r2,
    losR2: model2.submodels.avg_length_of_stay_days.cv_metrics.r2,
    losMae: model2.submodels.avg_length_of_stay_days.cv_metrics.mae,
  },
};
