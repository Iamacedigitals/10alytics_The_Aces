"""Standalone inference module for Model 2: Peer-Adjusted Resource Efficiency Frontier."""

import csv
import math
import os
import pickle

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PKL = os.path.join(HERE, "model2_efficiency_frontier.pkl")


def _predict_tree_row(tree: dict, row: list[float]) -> float:
    node = tree
    while not node["leaf"]:
        node = node["left"] if row[node["feat"]] <= node["thr"] else node["right"]
    return node["val"]


def _predict_reg(model: dict, X: list[list[float]]) -> list[float]:
    t = model["type"]
    if t == "gbdt":
        lr, init, trees = model["learning_rate"], model["init_val"], model["trees"]
        return [init + sum(lr * _predict_tree_row(tr, r) for tr in trees) for r in X]
    if t == "ridge":
        means, stds, beta = model["means"], model["stds"], model["beta"]
        Xs = [[(r[j] - means[j]) / stds[j] for j in range(len(means))] for r in X]
        if model["degree"] == 2:
            Xs = [r + [r[i] * r[j] for i in range(len(r)) for j in range(i, len(r))] for r in Xs]
        return [beta[0] + sum(beta[j + 1] * r[j] for j in range(len(r))) for r in Xs]
    if t == "blend":
        w1 = model["w1"]
        return [w1 * a + (1.0 - w1) * b for a, b in zip(_predict_reg(model["m1"], X), _predict_reg(model["m2"], X))]
    raise ValueError(f"Unsupported model type: {t}")


def load_model(path: str = MODEL_PKL) -> dict:
    with open(path, "rb") as f:
        return pickle.load(f)


def score_efficiency(record: dict, artifact: dict | None = None) -> dict:
    """
    Predict expected ED 4-hr %, elective wait weeks, and average length of stay
    from system resources + income_group. If actuals are supplied, also returns
    the Peer-Adjusted Efficiency Frontier Score (higher = more efficient than peers).
    """
    art = artifact or load_model()
    spend = float(record["health_spend_per_capita_usd"])
    beds = float(record["beds_per_1000"])
    docs = float(record["doctors_per_1000"])
    nurs = float(record["nurses_per_1000"])
    ig = str(record["income_group"])
    oh = [1.0 if ig == lvl else 0.0 for lvl in art["income_levels"]]

    x_raw = [[spend, beds, docs, nurs] + oh]
    x_log = [[math.log1p(spend), beds, docs, nurs] + oh]

    preds = {}
    for tname, sub in art["submodels"].items():
        X_in = x_log if sub["use_log_spend"] else x_raw
        preds[tname] = _predict_reg(sub["model"], X_in)[0]

    out = {
        "expected_ed_4hr_pct": round(preds["ed_4hr_pct"], 2),
        "expected_elective_wait_weeks": round(preds["elective_wait_weeks"], 2),
        "expected_avg_length_of_stay_days": round(preds["avg_length_of_stay_days"], 2),
    }

    if all(k in record for k in ("target_ed_4hr_pct", "target_elective_wait_weeks", "target_avg_length_of_stay_days")):
        ed_res = float(record["target_ed_4hr_pct"]) - preds["ed_4hr_pct"]
        wt_res = preds["elective_wait_weeks"] - float(record["target_elective_wait_weeks"])
        los_res = preds["avg_length_of_stay_days"] - float(record["target_avg_length_of_stay_days"])
        rs = art["residual_standardization"]
        score = (
            (ed_res - rs["ed"][0]) / rs["ed"][1]
            + (wt_res - rs["wait"][0]) / rs["wait"][1]
            + (los_res - rs["los"][0]) / rs["los"][1]
        ) / 3.0
        out["ed_efficiency_gap_pp"] = round(ed_res, 2)
        out["wait_efficiency_gain_wks"] = round(wt_res, 2)
        out["los_efficiency_gain_days"] = round(los_res, 2)
        out["peer_efficiency_frontier_score"] = round(score, 3)
    return out


if __name__ == "__main__":
    art = load_model()
    with open(os.path.join(HERE, "model2_efficiency_dataset.csv"), encoding="utf-8") as f:
        sample_rows = list(csv.DictReader(f))[:3]
    print(f"Loaded {art['model_name']}:")
    for tn, sub in art["submodels"].items():
        print(f"  {tn}: {sub['winner_family']} (CV R2={sub['cv_metrics']['r2']:.4f}, RMSE={sub['cv_metrics']['rmse']:.3f})")
    for i, row in enumerate(sample_rows, 1):
        print(f"  Sample {i}: {score_efficiency(row, art)}")
