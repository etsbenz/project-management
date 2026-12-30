import type { CurrencyCode, InvoiceStatus, PaperworkCategory, PaperworkStatus } from '../types/business';

const CURRENCY_STORAGE_KEY = 'comptoir_currency';

export function getPreferredCurrency(): CurrencyCode {
  try {
    const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (saved === 'EUR' || saved === 'DZD') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'DZD';
}

export function setPreferredCurrency(currency: CurrencyCode): void {
  try {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
  } catch {
    // ignore storage access issues
  }
}

export function formatCurrency(amount: number, currency?: CurrencyCode): string {
  const activeCurrency = currency ?? getPreferredCurrency();
  const safeVal = Number.isFinite(amount) ? amount : 0;
  if (activeCurrency === 'DZD') {
    const formatted = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeVal);
    return `${formatted} DA`;
  }
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeVal);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateFr(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: 'Brouillon',
  sent: 'En attente',
  paid: 'Payée',
  overdue: 'En retard',
  cancelled: 'Annulée',
};

export const INVOICE_STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft: 'text-slate-600',
  sent: 'text-amber-700',
  paid: 'text-emerald-700',
  overdue: 'text-red-700',
  cancelled: 'text-slate-400',
};

export const PAPERWORK_CATEGORY_LABELS: Record<PaperworkCategory, string> = {
  fiscal: 'Fiscal & TVA',
  social: 'Social & URSSAF',
  juridique: 'Juridique & Statuts',
  contrats: 'Contrats & Clients',
  assurances: 'Assurances & Banques',
  fournisseurs: 'Fournisseurs',
  autre: 'Autre dossier',
};

export const PAPERWORK_STATUS_LABELS: Record<PaperworkStatus, string> = {
  todo: 'À faire',
  in_progress: 'En cours',
  done: 'À jour',
  archived: 'Archivé',
};

export const PAPERWORK_STATUS_STYLES: Record<PaperworkStatus, string> = {
  todo: 'text-amber-700',
  in_progress: 'text-blue-700',
  done: 'text-emerald-700',
  archived: 'text-slate-400',
};

export const STOCK_UNITS = ['U', 'ML', 'M²', 'M³', 'H', 'Tonne/Km', 'unité', 'kg', 'litre', 'mètre', 'carton', 'heure', 'lot'] as const;

export const TVA_RATES = [19, 9, 20, 10, 5.5, 0] as const;

export function getStockHealth(quantity: number, minThreshold: number): {
  label: string;
  colorClass: string;
  level: 'ok' | 'low' | 'out';
} {
  if (quantity <= 0) {
    return { label: 'Rupture', colorClass: 'text-red-700', level: 'out' };
  }
  if (quantity <= minThreshold) {
    return { label: 'Stock faible', colorClass: 'text-amber-700', level: 'low' };
  }
  return { label: 'En stock', colorClass: 'text-emerald-700', level: 'ok' };
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

const FR_UNITS = [
  'zéro',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
  'treize',
  'quatorze',
  'quinze',
  'seize',
  'dix-sept',
  'dix-huit',
  'dix-neuf',
] as const;

const FR_TENS = [
  '',
  '',
  'vingt',
  'trente',
  'quarante',
  'cinquante',
  'soixante',
  'soixante',
  'quatre-vingt',
  'quatre-vingt',
] as const;

function convertUnder100Fr(n: number, allowFinalS: boolean): string {
  if (n < 20) return FR_UNITS[n];
  const ten = Math.floor(n / 10);
  const unit = n % 10;

  if (ten === 7 || ten === 9) {
    const sub = 10 + unit;
    if (ten === 7 && unit === 1) {
      return 'soixante et onze';
    }
    return `${FR_TENS[ten]}-${FR_UNITS[sub]}`;
  }

  if (ten === 8) {
    if (unit === 0) {
      return allowFinalS ? 'quatre-vingts' : 'quatre-vingt';
    }
    return `quatre-vingt-${FR_UNITS[unit]}`;
  }

  if (unit === 0) return FR_TENS[ten];
  if (unit === 1) return `${FR_TENS[ten]} et un`;
  return `${FR_TENS[ten]}-${FR_UNITS[unit]}`;
}

function convertUnder1000Fr(n: number, allowFinalS: boolean): string {
  if (n < 100) return convertUnder100Fr(n, allowFinalS);
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const hundredWord = hundreds === 1 ? 'cent' : `${FR_UNITS[hundreds]} cent`;

  if (rest === 0) {
    return hundreds > 1 && allowFinalS ? `${hundredWord}s` : hundredWord;
  }
  return `${hundredWord} ${convertUnder100Fr(rest, allowFinalS)}`;
}

function convertIntegerToFrench(value: number): string {
  if (value === 0) return 'zéro';

  const parts: string[] = [];
  let remaining = value;

  const billions = Math.floor(remaining / 1_000_000_000);
  if (billions > 0) {
    const word = convertUnder1000Fr(billions, true);
    parts.push(`${word} ${billions > 1 ? 'milliards' : 'milliard'}`);
    remaining %= 1_000_000_000;
  }

  const millions = Math.floor(remaining / 1_000_000);
  if (millions > 0) {
    const word = convertUnder1000Fr(millions, true);
    parts.push(`${word} ${millions > 1 ? 'millions' : 'million'}`);
    remaining %= 1_000_000;
  }

  const thousands = Math.floor(remaining / 1_000);
  if (thousands > 0) {
    if (thousands === 1) {
      parts.push('mille');
    } else {
      parts.push(`${convertUnder1000Fr(thousands, false)} mille`);
    }
    remaining %= 1_000;
  }

  if (remaining > 0) {
    parts.push(convertUnder1000Fr(remaining, true));
  }

  return parts.join(' ');
}

export function formatAmountInWordsFr(amount: number, currency?: CurrencyCode): string {
  const activeCurrency = currency ?? getPreferredCurrency();
  const isNegative = Number.isFinite(amount) && amount < 0;
  const safeVal = Number.isFinite(amount) ? Math.abs(amount) : 0;
  const totalCentimes = Math.round(safeVal * 100);
  const integerPart = Math.floor(totalCentimes / 100);
  const centimes = totalCentimes % 100;

  const words = convertIntegerToFrench(integerPart);
  const isExactLargeUnit = integerPart >= 1_000_000 && integerPart % 1_000_000 === 0;

  let mainUnit: string;
  if (activeCurrency === 'DZD') {
    const noun = integerPart <= 1 ? 'dinar algérien' : 'dinars algériens';
    mainUnit = isExactLargeUnit ? `de ${noun}` : noun;
  } else {
    const noun = integerPart <= 1 ? 'euro' : 'euros';
    mainUnit = isExactLargeUnit ? `d’${noun}` : noun;
  }

  let result = `${words} ${mainUnit}`;
  if (centimes > 0) {
    const centWords = convertIntegerToFrench(centimes);
    const centUnit = centimes === 1 ? 'centime' : 'centimes';
    result += ` et ${centWords} ${centUnit}`;
  }

  if (isNegative) {
    result = `moins ${result}`;
  }

  return result.charAt(0).toUpperCase() + result.slice(1);
}

