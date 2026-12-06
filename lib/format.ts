export function formatMoney(value: number, fractionDigits = 0) {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })}`;
}

export function formatCompact(value: number, digits = 1) {
  if (value >= 1_000_000_000) return `${trim(value / 1_000_000_000, digits)}B`;
  if (value >= 1_000_000) return `${trim(value / 1_000_000, digits)}M`;
  if (value >= 1_000) return `${trim(value / 1_000, digits)}k`;
  return `${Math.round(value)}`;
}

function trim(value: number, digits: number) {
  return value.toFixed(digits).replace(/\.0+$/, "");
}

export function formatSigned(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}

export function formatNumber(value: number) {
  return value.toLocaleString("en-US");
}
