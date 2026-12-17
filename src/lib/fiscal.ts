/**
 * Fiscal data for electronic invoicing (mirrors the backend's
 * `utils/fiscal/ecuador.ts`). The backend is the source of truth; these checks
 * only give the user immediate feedback.
 *
 * - Cédula: 10 digits, province 01–24 or 30, third digit 0–5, module-10 check digit.
 * - RUC persona natural (third digit < 6): valid cédula + 3-digit suffix ≠ 000.
 * - RUC sociedad pública (third digit 6): module-11 check digit at position 9,
 *   4-digit suffix ≠ 0000.
 * - RUC sociedad privada (third digit 9): valid province + 3-digit suffix ≠ 000.
 *   Module 11 is intentionally NOT enforced (the SRI has issued RUCs that fail it).
 */

export const FISCAL_COUNTRIES = [{ code: "EC", label: "Ecuador" }] as const;
export type FiscalCountry = (typeof FISCAL_COUNTRIES)[number]["code"];
export const DEFAULT_FISCAL_COUNTRY: FiscalCountry = "EC";

/** Placeholder the backend backfilled into accounts created before fiscal data was required. */
export const DUMMY_FISCAL_ID = "PENDIENTE";

const CEDULA_COEFFICIENTS = [2, 1, 2, 1, 2, 1, 2, 1, 2];
const PUBLIC_RUC_COEFFICIENTS = [3, 2, 7, 6, 5, 4, 3, 2];

function digitsOf(value: string): number[] {
  return value.split("").map(Number);
}

function validProvince(value: string): boolean {
  const province = Number(value.slice(0, 2));
  return (province >= 1 && province <= 24) || province === 30;
}

export function isValidCedula(value: string): boolean {
  if (!/^\d{10}$/.test(value)) return false;
  if (!validProvince(value)) return false;
  const d = digitsOf(value);
  if (d[2]! >= 6) return false;
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    let product = d[i]! * CEDULA_COEFFICIENTS[i]!;
    if (product >= 10) product -= 9;
    sum += product;
  }
  return (10 - (sum % 10)) % 10 === d[9];
}

function isValidPublicRuc(value: string): boolean {
  const d = digitsOf(value);
  let sum = 0;
  for (let i = 0; i < 8; i += 1) sum += d[i]! * PUBLIC_RUC_COEFFICIENTS[i]!;
  const remainder = sum % 11;
  const check = remainder === 0 ? 0 : 11 - remainder;
  if (check === 10) return false;
  return check === d[8] && value.slice(9) !== "0000";
}

/** Validates an Ecuadorian cédula (10 digits) or RUC (13 digits). */
export function isValidEcuadorId(raw: string): boolean {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) return false;
  if (value.length === 10) return isValidCedula(value);
  if (value.length !== 13) return false;
  if (!validProvince(value)) return false;

  const third = Number(value[2]);
  if (third < 6) {
    return value.slice(10) !== "000" && isValidCedula(value.slice(0, 10));
  }
  if (third === 6) return isValidPublicRuc(value);
  if (third === 9) return value.slice(10) !== "000";
  return false;
}

export function isValidFiscalId(country: string, raw: string): boolean {
  return country === "EC" && isValidEcuadorId(raw);
}

/** True when the profile has fiscal data the backend will accept for invoicing. */
export function hasValidFiscalData(
  profile: { fiscalCountry?: string | null; fiscalId?: string | null } | null | undefined,
): boolean {
  if (!profile?.fiscalCountry || !profile.fiscalId) return false;
  return isValidFiscalId(profile.fiscalCountry.toUpperCase(), profile.fiscalId);
}

/** Value to show in the form: the dummy placeholder is shown empty. */
export function editableFiscalId(fiscalId: string | null | undefined): string {
  if (!fiscalId || fiscalId === DUMMY_FISCAL_ID) return "";
  return fiscalId;
}

export function editableFiscalCountry(
  country: string | null | undefined,
): FiscalCountry {
  const upper = country?.toUpperCase();
  return FISCAL_COUNTRIES.find((c) => c.code === upper)?.code ?? DEFAULT_FISCAL_COUNTRY;
}

export const FISCAL_MESSAGES = {
  invalidId: "El RUC o cédula no es válido.",
  unsupportedCountry: "Por ahora solo facturamos a empresas de Ecuador.",
  requiredId: "Escribe el RUC o cédula de tu empresa.",
  requiredCountry: "Elige el país fiscal.",
  idHint:
    "Se usa para emitir tu factura electrónica. El nombre de la empresa aparece como razón social.",
  dataRequired: "Para emitir tu factura necesitamos el RUC o cédula de tu empresa.",
} as const;
