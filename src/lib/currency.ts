/**
 * Currency conversion utilities for Nigerian Naira (NGN)
 * 1 Naira = 100 kobo
 */

/**
 * Convert Naira to kobo
 * @param naira - Amount in Naira
 * @returns Amount in kobo (rounded to nearest integer)
 */
export function nairaToKobo(naira: number | null | undefined): number | null {
  if (naira === null || naira === undefined) {
    return null
  }
  return Math.round(naira * 100)
}

/**
 * Convert kobo to Naira
 * @param kobo - Amount in kobo
 * @returns Amount in Naira
 */
export function koboToNaira(kobo: number | null | undefined): number | null {
  if (kobo === null || kobo === undefined) {
    return null
  }
  return kobo / 100
}

/**
 * Format amount in kobo as Naira string for display
 * @param kobo - Amount in kobo
 * @returns Formatted string like "₦1,234.50"
 */
export function formatKoboAsNaira(kobo: number | null | undefined): string {
  if (kobo === null || kobo === undefined) {
    return "₦0.00"
  }
  const naira = kobo / 100
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

/**
 * Format amount in Naira for display
 * @param naira - Amount in Naira
 * @returns Formatted string like "₦1,234.50"
 */
export function formatNaira(naira: number | null | undefined): string {
  if (naira === null || naira === undefined) {
    return "₦0.00"
  }
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}
