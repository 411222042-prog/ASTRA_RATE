const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

const FRAGMENT_BASE = process.env.FRAGMENT_API_BASE || "https://api-stars.duckdns.org";
const BYBIT_BASES = (process.env.BYBIT_API_BASES || "https://api.bybit.com,https://api.bytick.com")
  .split(",").map(x => x.trim()).filter(Boolean);

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      "Accept": "application/json",
      "User-Agent": "ASTRA-RATE/1.1"
    },
    signal: AbortSignal.timeout(12000)
  });
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}${body ? `: ${body.slice(0, 180)}` : ""}`);
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new Error("Сервис вернул ответ не в формате JSON");
  }
}

function findGram(obj) {
  if (!obj || typeof obj !== "object") return null;
  if (obj.gram !== undefined && obj.gram !== null && Number.isFinite(Number(obj.gram))) {
    return Number(obj.gram);
  }
  for (const value of Object.values(obj)) {
    const found = findGram(value);
    if (found !== null) return found;
  }
  return null;
}

async function getFragment(amount) {
  const url = `${FRAGMENT_BASE}/api/v1/prices/quote?product=stars&amount=${amount}`;
  const data = await fetchJson(url);
  const gramTotal = findGram(data);
  if (!Number.isFinite(gramTotal) || gramTotal <= 0) {
    throw new Error("В ответе Fragment API не найдена цена в GRAM");
  }
  return { fragmentGramTotal: gramTotal, fragmentStale: Boolean(data?.stale) };
}

async function getBybit() {
  const errors = [];
  for (const base of BYBIT_BASES) {
    try {
      const data = await fetchJson(`${base}/v5/market/tickers?category=spot&symbol=GRAMUSDT`);
      const price = Number(data?.result?.list?.[0]?.lastPrice);
      if (data?.retCode !== 0 || !Number.isFinite(price) || price <= 0) {
        throw new Error(data?.retMsg || "Bybit не вернул цену GRAMUSDT");
      }
      return { gramUsdt: price, bybitSource: base };
    } catch (error) {
      errors.push(`${new URL(base).hostname}: ${error.message}`);
    }
  }
  throw new Error(errors.join(" | "));
}

app.get("/api/rates", async (req, res) => {
  const requested = Math.floor(Number(req.query.amount) || 2500);
  const amount = Math.max(50, Math.min(1000000, requested));

  const [fragmentResult, bybitResult] = await Promise.allSettled([
    getFragment(amount),
    getBybit()
  ]);

  const payload = {
    amount,
    updatedAt: new Date().toISOString(),
    fragment: fragmentResult.status === "fulfilled"
      ? { ok: true, ...fragmentResult.value }
      : { ok: false, error: fragmentResult.reason?.message || "Ошибка Fragment" },
    bybit: bybitResult.status === "fulfilled"
      ? { ok: true, ...bybitResult.value }
      : { ok: false, error: bybitResult.reason?.message || "Ошибка Bybit" }
  };

  if (fragmentResult.status === "fulfilled") {
    payload.fragmentGramTotal = fragmentResult.value.fragmentGramTotal;
    payload.fragmentStale = fragmentResult.value.fragmentStale;
  }
  if (bybitResult.status === "fulfilled") {
    payload.gramUsdt = bybitResult.value.gramUsdt;
    payload.bybitSource = bybitResult.value.bybitSource;
  }

  res.set("Cache-Control", "no-store");
  const anyOk = fragmentResult.status === "fulfilled" || bybitResult.status === "fulfilled";
  res.status(anyOk ? 200 : 502).json(payload);
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => console.log(`ASTRA RATE запущен на порту ${PORT}`));
