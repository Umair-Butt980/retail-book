/**
 * The shop's currency symbol. This is deployment-level configuration rather
 * than a setting — a shop does not change the money it takes.
 */
export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || "Rs";
