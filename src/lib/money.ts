// Money arrives as nano-USD in a decimal string. It never goes through
// `number`: a balance can be larger than Number.MAX_SAFE_INTEGER nano.

const NANO_PER_CENT = 10_000_000n;

const groupDigits = new Intl.NumberFormat("en-US");

/** Non-negative nano-USD rounded half up to the cent: 1840255000000n -> [1840n, "26"]. */
function toDollarsAndCents(nano: bigint): [dollars: bigint, cents: string] {
  const cents = (nano + NANO_PER_CENT / 2n) / NANO_PER_CENT;
  return [cents / 100n, (cents % 100n).toString().padStart(2, "0")];
}

/** "1840250000000" -> "$1,840.25". Rounds half up to the cent. */
export function formatNanoUsd(nano: string): string {
  const value = BigInt(nano);
  if (value < 0n) return `-${formatNanoUsd((-value).toString())}`;

  const [dollars, cents] = toDollarsAndCents(value);
  if (dollars === 0n && cents === "00" && value > 0n) return "<$0.01";
  return `$${groupDigits.format(dollars)}.${cents}`;
}

/** Sum of nano-USD strings, as a nano-USD string. */
export function sumNano(amounts: string[]): string {
  return amounts.reduce((total, amount) => total + BigInt(amount), 0n).toString();
}

const USD_INPUT = /^\$?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;

/** "$1,250.50" -> "1250500000000". Null if not USD with at most 2 decimals; never rounds. */
export function parseUsdToNano(input: string): string | null {
  const match = USD_INPUT.exec(input.trim());
  if (!match) return null;
  const dollars = BigInt(match[1].replaceAll(",", ""));
  const cents = BigInt((match[2] ?? "").padEnd(2, "0"));
  return ((dollars * 100n + cents) * NANO_PER_CENT).toString();
}

/** "500000000000" -> "500.00", for an input. Rounds half up to the cent. */
export function nanoToUsdInput(nano: string): string {
  const [dollars, cents] = toDollarsAndCents(BigInt(nano));
  return `${dollars}.${cents}`;
}
