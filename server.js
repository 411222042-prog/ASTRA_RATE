const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

const FRAGMENT_BASE = "https://api-stars.duckdns.org";
const BYBIT_URL = "https://api.bybit.com/v5/market/tickers?category=spot&symbol=GRAMUSDT";

function findGram(obj) {
  if (!obj || typeof obj !== "object") return null;
  if (obj.gram !== undefined && obj.gram !== null) return obj.gram;
  for (const value of Object.values(obj)) {
    const found = findGram(value);
    if (found !== null) return found;
  }
  return null;
}

app.get("/api/rates", async (req, res) => {
  const amount = Math.max(50, Math.min(1000000, Math.floor(Number(req.query.amount) || 2500)));

  try {
    const [fragmentResponse, bybitResponse] = await Promise.all([
      fetch(`${FRAGMENT_BASE}/api/v1/prices/quote?product=stars&amount=${amount}`, {
        headers: { "Accept": "application/json" },
        signal: AbortSignal.timeout(15000)
      }),
      fetch(BYBIT_URL, {
        headers: { "Accept": "application/json" },
        signal: AbortSignal.timeout(15000)
      })
    ]);

    if (!fragmentResponse.ok) {
      throw new Error(`Fragment API ответил HTTP ${fragmentResponse.status}`);
    }
    if (!bybitResponse.ok) {
      throw new Error(`Bybit ответил HTTP ${bybitResponse.status}`);
    }

    const fragment = await fragmentResponse.json();
    const bybit = await bybitResponse.json();

    const gramTotal = Number(findGram(fragment));
    const bybitPrice = Number(bybit?.result?.list?.[0]?.lastPrice);

    if (!Number.isFinite(gramTotal) || gramTotal <= 0) {
      throw new Error("Не удалось распознать цену GRAM в ответе Fragment API");
    }
    if (bybit?.retCode !== 0 || !Number.isFinite(bybitPrice) || bybitPrice <= 0) {
      throw new Error("Bybit не вернул корректную цену пары GRAMUSDT");
    }

    res.set("Cache-Control", "no-store");
    res.json({
      amount,
      fragmentGramTotal: gramTotal,
      gramUsdt: bybitPrice,
      fragmentStale: Boolean(fragment?.stale),
      updatedAt: new Date().toISOString(),
      sources: {
        fragment: `${FRAGMENT_BASE}/api/v1/prices/quote`,
        bybit: "Bybit V5 Spot GRAMUSDT"
      }
    });
  } catch (error) {
    res.status(502).json({
      error: error.message || "Не удалось получить курсы",
      updatedAt: new Date().toISOString()
    });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`ASTRA RATE запущен на порту ${PORT}`);
});
