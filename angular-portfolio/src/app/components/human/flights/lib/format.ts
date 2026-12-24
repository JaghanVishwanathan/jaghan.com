export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2024-01-22" -> "22 Jan 2024" (or "22 Jan" without the year). */
export const day = (s: string, y = true): string => {
  const [a, b, c] = s.split('-');
  return +c + ' ' + MONTHS[+b - 1] + (y ? ' ' + a : '');
};

/** Country names by code. A new country also needs an outline in countries.json; update the "Six countries" heading too. */
export const NAMES: Record<string, string> = {
  IN: 'India', AE: 'UAE', DE: 'Germany', MY: 'Malaysia', TH: 'Thailand', HR: 'Croatia'
};

/** Hand-written lines for particular flights, keyed by date + route. Add your own here. */
export const NOTES: Record<string, string> = {
  '2024-01-22BLRBOM': 'India’s first A350, on its first scheduled passenger flight.',
  '2024-01-22BOMMAA': 'Second leg of the A350’s first day in service.'
};
