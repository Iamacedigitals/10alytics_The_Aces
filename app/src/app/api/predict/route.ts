import { NextResponse } from "next/server";
import {
  predictBurnout,
  scoreEfficiency,
  type Model1Features,
  type Model2Inputs,
} from "@/lib/ml-engine";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body.model === "burnout" && body.features) {
      const result = predictBurnout(body.features as Model1Features);
      return NextResponse.json({ ok: true, model: "burnout_gbdt", result });
    }
    if (body.model === "efficiency" && body.features) {
      const result = scoreEfficiency(body.features as Model2Inputs);
      return NextResponse.json({ ok: true, model: "efficiency_frontier", result });
    }
    return NextResponse.json(
      { ok: false, error: "Specify model: 'burnout' or 'efficiency' with features." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
