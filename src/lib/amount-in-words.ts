const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

/** 0–99 in words. */
function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const tens = TENS[Math.floor(n / 10)];
  const ones = ONES[n % 10];
  return ones ? `${tens} ${ones}` : tens;
}

/** 0–999 in words. */
function threeDigits(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundreds) parts.push(`${ONES[hundreds]} Hundred`);
  if (rest) parts.push(twoDigits(rest));
  return parts.join(" ");
}

/**
 * Whole numbers in words using the South Asian scale the shop's customers
 * read bills in: thousand, lakh, crore, arab.
 */
export function numberToWords(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return "Zero";

  const groups: { divisor: number; label: string }[] = [
    { divisor: 1_00_00_00_000, label: "Arab" },
    { divisor: 1_00_00_000, label: "Crore" },
    { divisor: 1_00_000, label: "Lakh" },
    { divisor: 1_000, label: "Thousand" },
  ];

  let remaining = n;
  const parts: string[] = [];

  for (const { divisor, label } of groups) {
    const count = Math.floor(remaining / divisor);
    if (count > 0) {
      // Each group itself can run to three digits (e.g. 999 crore).
      parts.push(`${threeDigits(count)} ${label}`);
      remaining %= divisor;
    }
  }

  if (remaining > 0) parts.push(threeDigits(remaining));
  return parts.join(" ");
}

/**
 * The line printed under a bill total, e.g.
 * "Rupees: Sixteen Thousand Five Hundred And Paisa: Sixty Only".
 */
export function amountInWords(amount: number, currencyName = "Rupees", fractionName = "Paisa"): string {
  const safe = Math.abs(Number(amount) || 0);
  const whole = Math.floor(safe);
  // Round the remainder rather than truncating, so 0.595 reads as 60 paisa.
  const fraction = Math.round((safe - whole) * 100);

  // Rounding can tip the fraction over to a whole unit.
  if (fraction === 100) return `${currencyName}: ${numberToWords(whole + 1)} Only`;

  const head = `${currencyName}: ${numberToWords(whole)}`;
  if (fraction === 0) return `${head} Only`;
  return `${head} And ${fractionName}: ${numberToWords(fraction)} Only`;
}
