/**
 * Preis-/Kostenmodell fuer KI-Auftraege. Listenpreise USD je 1 Mio. Tokens (Anthropic, Stand 2026-11).
 * Vor Produktivbetrieb gegen tatsaechliche Rechnung abgleichen; FX-Kurs ist Konfiguration, keine Live-Quelle.
 */
export const MODEL_PRICES_USD: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

export const USD_EUR = Number(process.env.USD_EUR_RATE ?? "0.95");

export function costFromUsage(model: string, inputTokens: number, outputTokens: number) {
  const p = MODEL_PRICES_USD[model] ?? MODEL_PRICES_USD["claude-opus-5-5"];
  const usd = (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
  return {
    usd,
    eurMicros: Math.ceil(usd * USD_EUR * 1_000_000),
    fx: USD_EUR,
  };
}

/** Konservative Reservierung pro Textentwurf: 6k Input + 6k Output Tokens (inkl. Denkanteil). */
export function estimateDraftCostMicros(model = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5") {
  return costFromUsage(model, 6_000, 6_000).eurMicros;
}
