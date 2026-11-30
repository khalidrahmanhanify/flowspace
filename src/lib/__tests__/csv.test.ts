import { describe, expect, it } from 'vitest';
import { escapeCsvCell, safeFilename, toCsv } from '../export/csv';

describe('CSV export', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(42)).toBe('42');
  });

  it('neutralises spreadsheet formulas', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+1')).toBe("'+1");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
  });

  it('builds a header row and CRLF-terminated rows', () => {
    const csv = toCsv(
      [{ a: 'x', b: 'y,z' }],
      [
        { header: 'A', value: (r) => r.a },
        { header: 'B', value: (r) => r.b },
      ],
    );
    expect(csv).toBe('A,B\r\nx,"y,z"\r\n');
  });

  it('makes safe filenames', () => {
    expect(safeFilename('FlowSpace Design Team: Q1/Report.csv')).toBe(
      'flowspace-design-team-q1-report.csv',
    );
  });
});
