/**
 * Rupees without paise, grouped the Indian way: 1500 -> "₹1,500", 150000 -> "₹1,50,000".
 * Always formatted with en-IN: the ml-IN locale data groups as "₹150,000", which
 * looks wrong to Indian readers, and the digits are the same in both languages.
 */
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function formatINR(amount: number): string {
  return inr.format(amount)
}
