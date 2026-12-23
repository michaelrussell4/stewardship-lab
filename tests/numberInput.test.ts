import { describe, expect, it } from 'vitest';
import {
  computeNextCaretPosition,
  formatNumberWithCommas,
  parseGroupedNumber,
} from '../src/finance/numberInput';

describe('numberInput', () => {
  describe('formatNumberWithCommas', () => {
    it('groups integer digits with thousand separators', () => {
      expect(formatNumberWithCommas('1000')).toBe('1,000');
      expect(formatNumberWithCommas('1250000.5')).toBe('1,250,000.5');
      expect(formatNumberWithCommas('1000.')).toBe('1,000.');
      expect(formatNumberWithCommas('0.05')).toBe('0.05');
      expect(formatNumberWithCommas('')).toBe('');
    });

    it('normalizes leading zeros, extra dots, and non-numeric characters', () => {
      expect(formatNumberWithCommas('0001234')).toBe('1,234');
      expect(formatNumberWithCommas('000')).toBe('0');
      expect(formatNumberWithCommas('.5')).toBe('0.5');
      expect(formatNumberWithCommas('.')).toBe('0.');
      expect(formatNumberWithCommas('1.2.3')).toBe('1.23');
      expect(formatNumberWithCommas('$12abc34')).toBe('1,234');
      expect(formatNumberWithCommas('1234.56', false)).toBe('123,456');
    });

    it('handles negative values according to allowNegative', () => {
      expect(formatNumberWithCommas('-', true, false)).toBe('');
      expect(formatNumberWithCommas('-1234', true, false)).toBe('1,234');
      expect(formatNumberWithCommas('-', true, true)).toBe('-');
      expect(formatNumberWithCommas('-1234.5', true, true)).toBe('-1,234.5');
      expect(formatNumberWithCommas('-.5', true, true)).toBe('-0.5');
    });
  });

  describe('parseGroupedNumber', () => {
    it('parses formatted currency and grouped numbers', () => {
      expect(parseGroupedNumber('$1,250,000.25')).toBe(1250000.25);
      expect(parseGroupedNumber(' -1,000 ')).toBe(-1000);
      expect(parseGroupedNumber('0.05')).toBe(0.05);
    });

    it('returns null for empty or incomplete inputs', () => {
      expect(parseGroupedNumber('')).toBeNull();
      expect(parseGroupedNumber('-')).toBeNull();
      expect(parseGroupedNumber('.')).toBeNull();
      expect(parseGroupedNumber('-.')).toBeNull();
      expect(parseGroupedNumber('abc')).toBeNull();
    });
  });

  describe('computeNextCaretPosition', () => {
    it('preserves caret position when commas are inserted or removed', () => {
      // Typing trailing digit crosses 1,000 threshold: "1000|" -> "1,000|"
      expect(computeNextCaretPosition('1000', 4, '1,000')).toBe(5);
      // Inserting digit inside grouped number: "19|25,000" -> "1,9|25,000"
      expect(computeNextCaretPosition('1925,000', 2, '1,925,000')).toBe(3);
      // Deleting digit collapses comma: "1,2|0,000" -> "12|0,000"
      expect(computeNextCaretPosition('1,20,000', 3, '120,000')).toBe(2);
      // Caret at start stays at start
      expect(computeNextCaretPosition('1,250', 0, '1,250')).toBe(0);
      // Invalid character ignored without jumping caret forward
      expect(computeNextCaretPosition('1,2a50', 4, '1,250')).toBe(3);
      // Auto-inserted leading zero for bare decimal point
      expect(computeNextCaretPosition('.5', 1, '0.5')).toBe(2);
    });
  });
});
