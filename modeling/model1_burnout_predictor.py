"""Standalone inference module for Model 1: Early-Warning Staff Burnout Predictor."""

import csv
import math
import os
import pickle

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PKL = os.path.join(HERE, "model1_burnout_predictor.pkl")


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


def _sigmoid(z: float) -> float:
    return 1.0 / (1.0 + math.exp(-z)) if z >= 0 else math.exp(z) / (1.0 + math.exp(z))


def _predict_logi_proba(model: dict, X: list[list[float]]) -> list[float]:
    means, stds, w = model["means"], model["stds"], model["weights"]
    Xs = [[(r[j] - means[j]) / stds[j] for j in range(len(means))] for r in X]
    return [_sigmoid(w[0] + sum(w[j + 1] * r[j] for j in range(len(r)))) for r in Xs]


def load_model(path: str = MODEL_PKL) -> dict:
    with open(path, "rb") as f:
        return pickle.load(f)


def predict_burnout(record: dict[str, float], artifact: dict | None = None) -> dict:
    """Predict Q4 burnout_index and High-Risk Alert (>=70) from a feature dict."""
    art = artifact or load_model()
    feats = art["feature_names"]
    x_row = [[float(record[f]) for f in feats]]
    pred_score = _predict_reg(art["regressor"], x_row)[0]
    alert_prob = _predict_logi_proba(art["classifier_l2_logistic"], x_row)[0]
    high_risk = pred_score >= art["reg_alert_threshold"]
    tier = "RED (High Risk)" if pred_score >= art["reg_alert_threshold"] else ("AMBER (Watch)" if pred_score >= 65.0 else "GREEN (Stable)")
    return {
        "predicted_q4_burnout_index": round(pred_score, 2),
        "high_burnout_alert": bool(high_risk),
        "alert_probability": round(alert_prob, 3),
        "risk_tier": tier,
    }


if __name__ == "__main__":
    art = load_model()
    with open(os.path.join(HERE, "model1_burnout_dataset.csv"), encoding="utf-8") as f:
        sample_rows = list(csv.DictReader(f))[:3]
    print(f"Loaded {art['model_name']} | Winner: {art['regressor_family']} | CV R2={art['regressor_cv_metrics']['r2']:.4f}, AUC={art['reg_alert_cv_metrics']['auc']:.4f}")
    for i, row in enumerate(sample_rows, 1):
        res = predict_burnout(row, art)
        print(f"  Sample {i}: Actual={row['target_burnout_index']} -> {res}")
