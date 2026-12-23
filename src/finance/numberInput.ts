/**
 * Pure formatting, parsing, and caret-preservation helpers for grouped
 * numeric text inputs (e.g., live thousand-separator commas while typing).
 */

const SIGNIFICANT_CHAR_RE = /[0-9.-]/;

export function formatNumberWithCommas(
  raw: string,
  allowDecimal = true,
  allowNegative = false,
): string {
  const trimmed = raw.trim();
  const isNegative = allowNegative && trimmed.startsWith('-');

  // Keep only digits and decimal points (when allowed).
  const sanitized = allowDecimal
    ? trimmed.replace(/[^0-9.]/g, '')
    : trimmed.replace(/[^0-9]/g, '');

  const dotIndex = allowDecimal ? sanitized.indexOf('.') : -1;
  const hasDot = dotIndex !== -1;

  let intPart = hasDot ? sanitized.slice(0, dotIndex) : sanitized;
  // Collapse any additional decimal points into the fractional digits.
  const fracPart = hasDot ? sanitized.slice(dotIndex + 1).replace(/\./g, '') : '';

  if (intPart === '' && !hasDot) {
    return isNegative ? '-' : '';
  }

  if (intPart === '' && hasDot) {
    intPart = '0';
  } else {
    intPart = intPart.replace(/^0+/, '') || '0';
  }

  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${isNegative ? '-' : ''}${groupedInt}${hasDot ? `.${fracPart}` : ''}`;
}

export function parseGroupedNumber(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') {
    return null;
  }
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function computeNextCaretPosition(
  prevText: string,
  prevCaret: number,
  formattedText: string,
): number {
  const clampedCaret = Math.max(0, Math.min(prevCaret, prevText.length));
  let significantBeforeCaret = 0;

  for (let i = 0; i < clampedCaret; i += 1) {
    if (SIGNIFICANT_CHAR_RE.test(prevText[i])) {
      significantBeforeCaret += 1;
    }
  }

  // Account for an auto-inserted leading zero when typing a bare decimal point (".5" -> "0.5").
  const trimmedPrev = prevText.trimStart();
  const insertedLeadingZero =
    (trimmedPrev.startsWith('.') && formattedText.startsWith('0.')) ||
    (trimmedPrev.startsWith('-.') && formattedText.startsWith('-0.'));

  if (insertedLeadingZero && significantBeforeCaret > 0) {
    significantBeforeCaret += 1;
  }

  if (significantBeforeCaret === 0) {
    return 0;
  }

  let seen = 0;
  for (let i = 0; i < formattedText.length; i += 1) {
    if (SIGNIFICANT_CHAR_RE.test(formattedText[i])) {
      seen += 1;
      if (seen === significantBeforeCaret) {
        return i + 1;
      }
    }
  }

  return formattedText.length;
}
