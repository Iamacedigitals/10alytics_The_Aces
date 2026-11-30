# Care Plus AI — Health Capacity, Burnout Early-Warning & Efficiency Copilot

Built by **Team The Aces** for the **10Alytics Hackathon 2026 (Track 1: Health — Healthcare Capacity, Supplies and Waste)**.

---

## Problem Statement
Healthcare authorities across 32 countries and 212 regions face two operational blind spots exposed by our data analysis:
1. **Staff burnout is spotted too late:** Burnout is only measured once a year in Q4 staff surveys—after unfilled clinical jobs (*r* = +0.76) and emergency room bottlenecks (*r* = −0.70) have already locked in multi-year waiting lists (for example, the UK cleared only **8.5%** of its elective surgery surge vs. **98%–105%** in Germany and the Nordics).
2. **Simple cost ratios mislead resource decisions:** Naive efficiency metrics (such as *ED performance per $1,000 spent*) are distorted by over 400× spending differences across income tiers, making it hard for leaders to tell whether extra funding is delivering care or being lost to operational strain and avoidable crisis procurement.

## Target Users
- **Primary Users:** Regional Health Authority Operations & Workforce Managers, and Hospital Capacity / HR Planners responsible for staffing, emergency flow, and routine surgery waiting lists.
- **Secondary Users:** Ministry of Health / Government Policy Officers and Hospital Procurement Leads who allocate budgets and critical supply buffers across regions.

## Our Solution
**Care Plus AI** is a minimalist, mobile- and tablet-responsive web application with three focused views:
- **Burnout Forecast:** Select any single nation (default: **Nigeria**) to forecast year-end staff burnout across all of its health regions **3–9 months early** using Q1–Q3 hospital metrics.
- **Action Simulator:** Pick any region within that nation, adjust plain-English operational levers (unfilled clinical jobs, emergency 4-hour performance, routine surgery wait time, ICU occupancy), and immediately preview the live impact on year-end burnout plus tailored action priorities.
- **Resource Efficiency:** Compare all 32 nations fairly against peers with similar budgets, beds, and staffing—using plain-English ratings alongside a toggle showing why unadjusted cost ratios mislead.

---

## Production Vision vs. Current Hackathon Prototype

| Layer | How It Works in Production (Real-World Vision) | How This Hackathon Prototype Works Today |
|---|---|---|
| **Data Connection** | Connects directly via secure APIs/ETL to a Ministry of Health data warehouse or hospital Health Information Exchange (live HR vacancy feeds, ED wait logs, ICU occupancy, surgical waitlists). | Uses the competition's 2018–2024 synthetic dataset (`32` nations, `212` regions) packaged as `src/data/regions_data.json`. |
| **ML Scoring** | Whenever new monthly or quarterly hospital data lands, `POST /api/predict` recalculates Burnout Forecasts and Peer Efficiency Scores in real time and pushes Red/Amber early-warning alerts to managers. | **Already 100% live in real time:** Both tuned ML models execute live in TypeScript—moving any Simulator slider runs the actual 120-tree GBDT model instantaneously. |
| **Model Updates** | Automatically re-tunes and refreshes model weights annually after each Q4 staff survey to prevent drift. | Trained and tuned once on the 2018–2024 challenge dataset via 5-fold Country-Grouped Cross-Validation. |

---

## How the ML Models Were Built & Run in Pure Next.js / TypeScript

### 1. Python Training & Hyperparameter Tuning
Both machine-learning models were trained and hyperparameter-tuned in Python directly on regional data extracted from `section1_formulas.xlsx` (`Date`, `Country`, `Fact`, and `Workforce` sheets) using **5-fold Country-Grouped Cross-Validation** (zero country leakage):

- **Model 1 — Early-Warning Staff Burnout Predictor** (`N = 1,272` region-years, 11 Q1–Q3 & prior-year features):
  - Grid-searched Ridge, Polynomial-Interaction Ridge, Weighted kNN, Gradient Boosted Decision Trees (GBDT), Ensemble Blends, and L2 Logistic Regression.
  - **Winning Model:** Tuned **GBDT Regressor** (`n_estimators=120, max_depth=4, learning_rate=0.04, min_samples_leaf=12`) achieving **CV R² = 0.626** (up from 0.559 untuned OLS), **MAE = 2.81 pts**, and **ROC-AUC = 0.902** (`83.6%` accuracy) for high-risk burnout alerts (`>= 70`).
- **Model 2 — Peer-Adjusted Resource Efficiency Frontier** (`N = 1,484` region-years, 5 resource & income-group features predicting 3 care targets):
  - **Average Hospital Stay:** Tuned **Ridge + GBDT Ensemble** (`log1p(spend)`) → **CV R² = 0.828, MAE = 0.98 days**.
  - **Emergency 4-Hr Performance:** Tuned **Ridge** (`alpha=5.0, log1p(spend)`) → **CV R² = 0.368, MAE = 6.30 pp**.
  - **Routine Surgery Waits:** Tuned **Ridge** (`alpha=500.0, log1p(spend)`) → **CV R² = 0.041** (confirming that static budgets/beds alone do not explain waiting lists—workforce retention and flow do).

### 2. Why We Didn't Need a Separate Python Backend (The Next.js / TypeScript Workaround)
Running a separate Python server alongside Next.js adds deployment friction, CORS configuration, and cold-start freezes on free-tier hosting during hackathon demos.

Because our tuned Python models consist purely of **decision-tree split thresholds** (GBDT) and **linear regression / logistic weights** (Ridge + Logistic), we serialized the exact trained `.pkl` artifacts into compact JSON files (`src/data/model1_burnout.json` — 128 KB; `src/data/model2_efficiency.json` — 29 KB) and implemented an exact, zero-dependency **TypeScript inference engine** (`src/lib/ml-engine.ts`) that reproduces the Python predictions identically:
- **0 ms slider latency** in the browser during live demos.
- **Server-side API route** also exposed at `POST /api/predict` (`src/app/api/predict/route.ts`) ready for live database integrations.
- **One-click Vercel deployment** with zero backend infrastructure to manage.

---

## Getting Started (Local Development)

### Prerequisites
- Node.js `>= 20`
- `pnpm` (`>= 9`)

### Run Locally
```bash
cd app
pnpm install
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build & Deploy to Vercel
```bash
pnpm build
pnpm start
```
To deploy on Vercel, import the repository, set **Root Directory** to `app`, and select **Framework Preset: Next.js**.

---

## Project Structure
```text
app/
├── src/
│   ├── app/
│   │   ├── api/predict/route.ts   # Server-side JSON inference endpoint
│   │   ├── globals.css            # 10Alytics-inspired minimalist styling
│   │   ├── layout.tsx             # Root layout & Inter typography
│   │   └── page.tsx               # App entry page
│   ├── components/
│   │   └── CarePlusApp.tsx        # Responsive UI + Welcome Modal + 3 Views
│   ├── data/
│   │   ├── model1_burnout.json    # Exported Python tuned GBDT + Logistic weights
│   │   ├── model2_efficiency.json # Exported Python tuned Ridge + GBDT weights
│   │   └── regions_data.json      # 212 regions & 32 countries dataset
│   └── lib/
│       └── ml-engine.ts           # Pure TypeScript ML inference & action engine
└── README.md
```

---

## Data & Scope Notice
Country reference attributes (WHO region, World Bank income group, EU/OECD membership, population) come from public sources. All clinical performance, workforce, and spending values are **simulated** for this challenge scenario and do not represent real-world evidence. The dataset contains no direct measures of medical supplies, waste volumes, or environmental impact.
