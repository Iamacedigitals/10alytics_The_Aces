
# CarePulse AI — Healthcare Capacity, Burnout Early-Warning & Efficiency Copilot

> **Team:** The Aces  
> **Competition:** 10Alytics Hackathon 2026  
> **Track:** Track 1 — Health: Healthcare Capacity, Supplies and Waste

CarePulse AI is a healthcare-system analytics and decision-support prototype designed to help regional health operations and workforce managers identify burnout risk earlier, explore operational interventions, and benchmark health-system performance against resource peers.

The repository combines exploratory and comparative analysis, Power BI dashboards, CSV handoffs, trained machine-learning models, and a Next.js application that brings model predictions and scenario simulation into an interactive interface.

---

# Table of Contents

1. [Project Overview](#project-overview)
2. [Project Background](#project-background)
3. [Problem Statement](#problem-statement)
4. [Project Objectives](#project-objectives)
5. [Proposed Solution](#proposed-solution)
6. [Target Users](#target-users)
7. [Core Features](#core-features)
8. [Analytical Workstreams](#analytical-workstreams)
9. [Machine Learning Models](#machine-learning-models)
10. [Model Validation and Performance](#model-validation-and-performance)
11. [Application Architecture](#application-architecture)
12. [Application Workflow](#application-workflow)
13. [Repository Structure](#repository-structure)
14. [Technology Stack](#technology-stack)
15. [Installation and Setup](#installation-and-setup)
16. [API Documentation](#api-documentation)
17. [Power BI Deliverables](#power-bi-deliverables)
18. [Dataset and Data Considerations](#dataset-and-data-considerations)
19. [Limitations and Responsible Use](#limitations-and-responsible-use)
20. [Team](#team)
21. [Acknowledgements](#acknowledgements)

---

# 1. Project Overview

**CarePulse AI** is an analytical and predictive decision-support platform developed to explore healthcare capacity, workforce burnout, and resource efficiency.

Healthcare systems operate under interconnected constraints involving workforce availability, emergency department performance, elective-care backlogs, inpatient capacity, expenditure, and patient demand.

CarePulse AI approaches these challenges through two complementary analytical and machine-learning workstreams:

### 1. Healthcare Workforce Burnout Prediction

The first workstream develops an early-warning model that predicts regional staff burnout using operational indicators and previous workforce outcomes.

Rather than relying exclusively on annual burnout measurements, the model uses operational information from the first three quarters of a year to estimate the burnout index for the fourth quarter.

### 2. Peer-Adjusted Healthcare Resource Efficiency

The second workstream evaluates healthcare-system performance relative to expected outcomes based on available resources and income-group characteristics.

It uses machine learning to estimate expected performance and compares actual outcomes against those expectations.

The resulting application provides three interactive views:

- Burnout Forecast
- What-If Simulator
- Resource Efficiency

Together, these components provide an environment for exploring operational pressure, anticipating workforce risks, and evaluating resource-adjusted performance.

---

# 2. Project Background

Healthcare systems must continuously balance workforce capacity, patient demand, operational efficiency, and resource availability.

Several indicators can reveal underlying pressure within a healthcare system:

- Clinical workforce vacancies.
- Emergency department waiting and performance.
- Elective surgery waiting times.
- Intensive Care Unit (ICU) occupancy.
- Respiratory illness activity.
- Excess mortality.
- Healthcare expenditure.
- Hospital and workforce capacity.

These indicators are interconnected. For example, sustained operational pressure can contribute to workforce fatigue, while workforce shortages can further reduce the capacity of healthcare facilities.

Similarly, healthcare systems with comparable expenditure may achieve different operational outcomes because of differences in staffing, infrastructure, and available resources.

CarePulse AI explores how analytical methods and machine learning can help identify these patterns and provide additional information for healthcare planning.

---

# 3. Problem Statement

The project focuses on two major healthcare management challenges.

## 3.1 Difficulty in Anticipating Workforce Burnout

Healthcare workforce burnout is often assessed through surveys and periodic workforce measurements.

However, these measurements may reveal problems only after operational pressure has accumulated.

Indicators such as:

- Increasing clinical vacancies.
- Declining emergency department performance.
- Increasing elective surgery waiting times.
- High ICU occupancy.
- Previous-year burnout levels.

may provide earlier signals of workforce strain.

Without a structured predictive approach, healthcare managers may struggle to identify regions that require intervention before burnout becomes more severe.

## 3.2 Difficulty in Evaluating Resource Efficiency

Comparing healthcare systems using expenditure alone can produce misleading conclusions.

For example, two countries may spend similar amounts per capita but have substantially different:

- Hospital bed availability.
- Doctor-to-population ratios.
- Nurse-to-population ratios.
- Income-group characteristics.

Consequently, evaluating performance using simple expenditure-to-outcome ratios may fail to account for differences in available resources.

CarePulse AI addresses this challenge through peer-adjusted performance modelling.

---

# 4. Project Objectives

The project aims to:

1. Analyse healthcare operational performance across countries and regions.
2. Investigate healthcare-system responses to operational shocks.
3. Identify indicators associated with workforce burnout.
4. Develop a machine-learning model for predicting regional burnout.
5. Estimate the probability of high-risk burnout alerts.
6. Develop resource-adjusted healthcare performance models.
7. Provide an interactive environment for exploring hypothetical operational scenarios.
8. Present analytical findings through Power BI dashboards.
9. Translate analytical and predictive outputs into an accessible decision-support interface.

---

# 5. Proposed Solution

CarePulse AI combines descriptive analytics, predictive modelling, and interactive scenario exploration.

The solution consists of three primary application modules.

## 5.1 Burnout Forecast

This module provides country-level summaries and region-level burnout predictions.

It uses operational information from Q1–Q3 and previous-year workforce indicators to estimate Q4 burnout.

The objective is to help healthcare managers identify regions that may require additional attention.

## 5.2 What-If Simulator

The simulator allows users to modify selected operational indicators and observe how the burnout model's predictions respond.

Users can explore hypothetical changes to:

- Clinical workforce vacancy rates.
- Emergency department four-hour performance.
- Elective surgery waiting times.
- ICU occupancy.

The application recalculates the forecast using the modified inputs and presents the resulting prediction alongside the baseline forecast.

## 5.3 Resource Efficiency

This module evaluates country-level healthcare performance relative to expected outcomes.

It estimates expected operational performance using healthcare expenditure, workforce availability, hospital beds, and income-group information.

Actual outcomes are then compared against model predictions to produce a peer-adjusted efficiency score.

---

# 6. Target Users

CarePulse AI is primarily designed for stakeholders involved in healthcare planning and resource management.

### Primary Users

- Regional healthcare operations managers.
- Healthcare workforce and HR planners.
- Hospital capacity managers.
- Regional health administrators.

### Secondary Users

- Ministries of Health.
- Healthcare policy stakeholders.
- Budget and resource-allocation teams.
- Healthcare procurement and planning departments.

---

# 7. Core Features

## 7.1 Burnout Forecast Dashboard

The dashboard allows users to select a country and examine burnout predictions across its health regions.

It provides:

- Country-level forecast summaries.
- Regional burnout predictions.
- High-risk region identification.
- Estimated burnout alert probabilities.
- Regional risk categorisation.

The application uses three risk categories:

| Category | Interpretation |
|---|---|
| Stable | Lower predicted burnout risk |
| Watch | Elevated burnout score requiring attention |
| High Risk | Predicted burnout score at or above the high-risk threshold |

The application uses a high-risk score threshold of 70, while the Watch category begins at 64.5.

## 7.2 Interactive What-If Simulator

The simulator provides a scenario-based interface for exploring changes in operational conditions.

Users select a region and modify its operational indicators.

The application then:

1. Retrieves the region's baseline features.
2. Applies the selected hypothetical changes.
3. Passes the modified feature vector to the burnout inference engine.
4. Generates a new burnout prediction.
5. Compares the scenario prediction with the baseline.
6. Presents suggested operational priorities.

This feature helps users explore how different operational conditions relate to predicted burnout.

It does not establish that changing an individual indicator will necessarily cause the predicted real-world outcome.

## 7.3 Resource Efficiency Dashboard

The resource efficiency module compares actual healthcare performance with expected performance.

It evaluates three operational outcomes:

- Emergency department four-hour performance.
- Elective surgery waiting time.
- Average inpatient length of stay.

The dashboard also provides a comparison against a naive efficiency approach to illustrate the limitations of unadjusted spending ratios.

---

# 8. Analytical Workstreams

The repository contains two major Power BI analytical workstreams.

## 8.1 General Performance Analysis

The General Performance workstream investigates healthcare-system performance across the study period.

It provides an overview of healthcare capacity, workforce conditions, expenditure, patient-flow indicators, and other operational measures.

The analysis includes:

- Hospital bed capacity.
- ICU occupancy.
- Emergency department four-hour performance.
- Elective waiting times.
- Excess mortality.
- Respiratory consultation measures.
- Average length of stay.
- Readmissions.
- Healthcare expenditure.
- Workforce vacancy rates.
- Workforce burnout.
- International recruitment.
- Operational strain indicators.

### Temporal Analysis

The executive handoff documents a baseline period covering:

**2018 Q1 – 2019 Q4**

The analysis excludes 2020 Q1 from the baseline.

The time series distinguishes between:

- Pre-pandemic period.
- Acute period.
- Recovery period.
- Post-pandemic period.

### Analytical Deliverables

The workstream contains:

- Power BI dashboard.
- Executive handoff document.
- Country-level KPI export.
- Population-weighted country-quarter dataset.
- Regional baseline handoff dataset.

These outputs provide analytical context and supporting data for the subsequent modelling and application development.

## 8.2 Shock Absorption Analysis

The Shock Absorption workstream examines how healthcare systems experienced the simulated shock period and the extent to which selected operational measures returned toward their baseline levels.

It investigates healthcare-system resilience using several operational indicators.

### Key Areas of Analysis

**ICU Capacity**

Examines ICU occupancy, shock intensity, and available capacity or headroom.

**Emergency Department Performance**

Evaluates changes in four-hour performance during the shock period and subsequent recovery.

**Respiratory Activity**

Examines changes in respiratory illness activity.

**Excess Mortality**

Investigates excess mortality during the shock period.

**Hospital Operations**

Evaluates changes in:

- Average length of stay.
- Elective waiting times.
- Healthcare capacity.

**Workforce Conditions**

Examines:

- Workforce burnout.
- Clinical vacancy rates.
- Changes in workforce-related indicators.

### Recovery and Absorption Measures

The exported datasets include measures relating to:

- Timing of operational peaks and troughs.
- Recovery periods.
- Absorption classifications.
- Recovery classifications.
- Income-group comparisons.
- Country-level rankings.

The purpose is to investigate differences in how healthcare systems absorbed operational pressure and recovered across the study period.

---

# 9. Machine Learning Models

CarePulse AI incorporates two primary machine-learning models.

## 9.1 Model 1 — Early-Warning Staff Burnout Predictor

### Objective

Predict the Q4 regional burnout index on a scale of 0–100 and estimate the probability of a high-risk burnout alert.

The model uses operational information from Q1–Q3 and previous-year workforce measurements.

### Input Features

| Feature | Description |
|---|---|
| `prev_burnout_index` | Previous year's burnout index |
| `prev_vacancy_rate_pct` | Previous year's unfilled clinical jobs rate |
| `q13_ed_4hr_pct` | Q1–Q3 average emergency four-hour performance |
| `q13_elective_wait_weeks` | Q1–Q3 average elective waiting time |
| `q13_icu_occupancy_pct` | Q1–Q3 average ICU occupancy |
| `q13_respiratory_illness_pct` | Q1–Q3 respiratory illness measure |
| `q13_excess_mortality_per_100k` | Q1–Q3 excess mortality per 100,000 |
| `yoy_d_ed_4hr_pct` | Year-over-year change in ED four-hour performance |
| `yoy_d_elective_wait_weeks` | Year-over-year change in elective waiting time |
| `yoy_d_icu_occupancy_pct` | Year-over-year change in ICU occupancy |
| `yoy_d_respiratory_illness_pct` | Year-over-year change in respiratory illness |

### Model Architecture

The burnout prediction workflow uses two complementary models.

**A. Burnout Score Regression**

A tuned Gradient Boosted Decision Tree (GBDT) regressor estimates the continuous Q4 burnout index.

**B. High-Risk Classification**

A logistic classification model estimates the probability of a high-risk burnout alert.

Combining regression and classification provides two different forms of information:

- The regression model estimates the expected burnout score.
- The classifier estimates the probability of a high-risk outcome.

### Model Outputs

- Predicted burnout score.
- Estimated high-risk alert probability.
- Risk classification.

The application clamps the predicted burnout score to the 0–100 range.

## 9.2 Model 2 — Peer-Adjusted Resource Efficiency Frontier

### Objective

Estimate expected healthcare operational outcomes based on available resources and income-group characteristics.

The model compares actual outcomes with predicted expectations to assess relative performance.

### Input Features

| Feature | Description |
|---|---|
| `health_spend_per_capita_usd` | Healthcare expenditure per capita in USD |
| `beds_per_1000` | Hospital beds per 1,000 population |
| `doctors_per_1000` | Doctors per 1,000 population |
| `nurses_per_1000` | Nurses per 1,000 population |
| `income_group` | Income-group category |

### Predicted Outcomes

The model estimates three healthcare performance indicators.

**1. Emergency Department Performance**

Predicts expected emergency department four-hour performance.

**2. Elective Surgery Waiting Time**

Predicts expected elective surgery waiting time.

**3. Average Length of Stay**

Predicts expected inpatient length of stay.

### Model Architecture

The model uses tuned regression algorithms for the individual outcomes.

| Target | Selected Model |
|---|---|
| ED four-hour performance | Ridge Regression |
| Elective waiting time | Ridge Regression |
| Average length of stay | Ridge + GBDT ensemble |

Log-transformed healthcare expenditure is used in the relevant model pipelines.

### Peer-Adjusted Performance

The model compares actual outcomes with expected outcomes.

The resulting residuals are used to construct a composite peer-efficiency score.

This provides a context-aware comparison that considers differences in healthcare resources and income groups.

---

# 10. Model Validation and Performance

Both modelling workstreams document five-fold Country-Grouped Cross-Validation.

This validation approach groups observations by country when constructing folds, reducing the risk of country-specific information appearing in both training and validation partitions.

## 10.1 Burnout Prediction Performance

### Regression Model

Selected model: Tuned Gradient Boosted Decision Tree.

| Metric | Result |
|---|---:|
| Cross-validated R² | 0.6262 |
| Cross-validated RMSE | 3.505 |
| Cross-validated MAE | 2.808 |

### High-Risk Classification Model

Selected model: Logistic Classifier.

| Metric | Result |
|---|---:|
| ROC-AUC | 0.9022 |
| F1 Score | 0.7060 |
| Accuracy | 83.6% |
| Precision | 68.6% |
| Recall | 72.8% |

## 10.2 Resource Efficiency Model Performance

| Outcome | Selected Model | Cross-validated R² | MAE |
|---|---|---:|---:|
| ED four-hour performance | Ridge, alpha=5.0 | 0.3677 | 6.303 percentage points |
| Elective waiting time | Ridge, alpha=500.0 | 0.0413 | 3.404 weeks |
| Average length of stay | Ridge + GBDT ensemble | 0.8276 | 0.978 days |

The elective waiting-time model has relatively low explanatory performance under cross-validation.

This indicates that the static resource variables used in the model explain only a limited proportion of elective waiting-time variation in the challenge dataset.

### Important Validation Consideration

These results describe model performance within the challenge dataset and its validation procedure.

They do not establish that the models will achieve equivalent performance on real-world healthcare data, future periods, or previously unseen healthcare systems.

---

# 11. Application Architecture

CarePulse AI uses a Next.js application with a TypeScript-based machine-learning inference engine.

The Python modelling workflow produces trained models and exported model parameters.

These exported parameters are consumed by the TypeScript inference engine, allowing the application to perform predictions without requiring a separate Python inference server.

### Architecture Overview

```mermaid
flowchart TD

    A[Challenge Dataset] --> B[Analytical Workstreams]

    B --> C[General Performance Analysis]
    B --> D[Shock Absorption Analysis]

    C --> E[Power BI Dashboards]
    D --> E

    A --> F[Python Model Development]

    F --> G[Burnout Prediction Model]
    F --> H[Resource Efficiency Model]

    G --> I[Exported Model Parameters]
    H --> I

    I --> J[JSON Model Files]

    J --> K[TypeScript ML Inference Engine]

    L[Next.js Application] --> K

    K --> M[Burnout Forecast]
    K --> N[What-If Simulator]
    K --> O[Resource Efficiency]

    L --> P[Prediction API]
```

### Application Components

**Frontend**

The frontend is implemented using Next.js and React.

It provides the interactive user interface and the three primary application modules.

**Model Data**

The application stores exported model parameters and regional information in JSON files.

**Inference Engine**

The TypeScript inference engine performs the model calculations required by the application.

**API Layer**

The Next.js API route exposes a prediction endpoint for server-side inference requests.

---

# 12. Application Workflow

## 12.1 Burnout Prediction Workflow

1. Regional records are loaded from the bundled dataset.
2. The application retrieves the required operational and workforce features.
3. The burnout regression model generates a predicted score.
4. The classification model estimates the hi
