/**
 * CSV utilities for tier-list import/export (Phase 7: CSV-01..CSV-06).
 *
 * Hand-rolled, dependency-free comma-delimited parser and serializer per the
 * milestone's "minimal deps" constraint (PROJECT.md). All functions here are
 * pure — no DOM/React dependencies — so they are directly unit-testable via
 * the standalone `csv.smoke.mts` script.
 */

import type { BulkUpsertEntryInput } from '@/types';
import type { SeasonPokemonInput } from '@/types';

/**
 * Parses raw CSV text into an array of raw string-cell rows.
 *
 * Supports double-quote-wrapped fields with `""` as an escaped quote (so
 * names like `Farfetch'd` and `Nidoran♀` survive), handles both `\n` and
 * `\r\n` line endings, and silently skips fully blank lines (D-CSV-07). The
 * header row is NOT stripped here — that is `validateCsvStructure`'s job.
 *
 * @example
 * parseCsvRows("name,pointValue\nPikachu,3\n") // [["name","pointValue"],["Pikachu","3"]]
 */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  const len = text.length;

  const pushField = (): void => {
    row.push(field);
    field = '';
  };

  const pushRow = (): void => {
    pushField();
    const isBlankLine = row.length === 1 && row[0].trim() === '';
    if (!isBlankLine) {
      rows.push(row);
    }
    row = [];
  };

  while (i < len) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += char;
      i += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }

    if (char === ',') {
      pushField();
      i += 1;
      continue;
    }

    if (char === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      pushRow();
      i += 1;
      continue;
    }

    if (char === '\n') {
      pushRow();
      i += 1;
      continue;
    }

    field += char;
    i += 1;
  }

  // Flush a trailing row that wasn't terminated by a newline.
  if (field.length > 0 || row.length > 0) {
    pushRow();
  }

  return rows;
}

/** One data row after structure validation. Tera keys exist only when the file has that column. */
export interface CsvTierRow {
  name: string;
  pointValue: string;
  teraEligibility?: string;
  teraPointValue?: string;
}

const CSV_COLUMNS = {
  name: 'name',
  pointvalue: 'pointValue',
  teraeligibility: 'teraEligibility',
  terapointvalue: 'teraPointValue',
} as const;
type CsvColumn = (typeof CSV_COLUMNS)[keyof typeof CSV_COLUMNS];

/**
 * Validates raw CSV rows and extracts the data rows.
 *
 * The header row is read by name (case-insensitive, trimmed, any order):
 * `name` and `pointValue` are required, `teraEligibility` and
 * `teraPointValue` are each optional, and any other header is an error.
 * Legacy fallback: a file with exactly 2 columns whose header does not match
 * `name`/`pointValue` keeps the original behaviour — row 0 is dropped
 * regardless of content (D-CSV-01) and the columns are read positionally as
 * name, pointValue (D-CSV-02).
 *
 * Returns `{ error }` if there are zero data rows after the header (D-CSV-06),
 * or if any data row's cell count differs from the header's (D-CSV-05) —
 * naming the offending row's 1-based position in the original file.
 */
export function validateCsvStructure(rows: string[][]): CsvTierRow[] | { error: string } {
  const header = rows[0] ?? [];
  const dataRows = rows.slice(1);

  if (dataRows.length === 0) {
    return { error: 'CSV file is empty — no data rows found after the header row.' };
  }

  const normalized = header.map((cell) => cell.trim().toLowerCase());
  const mapped = normalized.map(
    (cell) => (CSV_COLUMNS as Record<string, CsvColumn | undefined>)[cell],
  );
  const isNamedHeader =
    mapped.includes('name') && mapped.includes('pointValue') && mapped.every(Boolean);

  // Legacy positional 2-column file (unrecognised header row).
  const columns: CsvColumn[] =
    !isNamedHeader && header.length === 2 ? ['name', 'pointValue'] : (mapped as CsvColumn[]);

  if (isNamedHeader || header.length === 2) {
    if (new Set(columns).size !== columns.length) {
      return { error: 'CSV header lists a column more than once.' };
    }
  } else {
    const unknown = header.filter((_, i) => !mapped[i]).map((cell) => cell.trim());
    if (unknown.length > 0) {
      return {
        error: `Unrecognised CSV column${unknown.length === 1 ? '' : 's'}: ${unknown.join(', ')}. Expected name, pointValue and optionally teraEligibility, teraPointValue.`,
      };
    }
    const missing = (['name', 'pointValue'] as const).filter((c) => !mapped.includes(c));
    return {
      error: `CSV is missing the required column${missing.length === 1 ? '' : 's'}: ${missing.join(', ')}.`,
    };
  }

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    if (row.length !== columns.length) {
      const rowNumber = i + 2; // +1 for 0-index, +1 for the header row
      return { error: `Row ${rowNumber} has ${row.length} columns, expected ${columns.length}.` };
    }
  }

  return dataRows.map((row) => {
    const result: CsvTierRow = { name: '', pointValue: '' };
    columns.forEach((column, i) => {
      result[column] = row[i];
    });
    return result;
  });
}

const TERA_ELIGIBILITY_VALUES = ['DEFAULT', 'ALLOWED', 'BANNED'];

/**
 * Converts raw string-cell rows into the bulk-upsert request entry shape.
 *
 * `pointValue` is set ONLY when the trimmed cell parses to a finite integer
 * (`Number.isInteger`). In every other case — blank/whitespace-only
 * (D-CSV-03), non-numeric (e.g. `'abc'`), or numeric-but-non-integer (e.g.
 * `'3.5'`) — `pointValue` is omitted entirely. This is mandatory per WR-02
 * (PROJECT.md): the backend's `@IsInt()` has no per-entry catch, so sending a
 * float 400s the ENTIRE batch, whereas an omitted pointValue comes back as a
 * single per-entry `INVALID_POINT_VALUE` failure inside the 200 result array.
 * Never throws client-side — malformed rows are still included so the
 * backend can report them per-row.
 *
 * Tera columns (only when the file has them): a blank cell becomes `null`
 * (reset); `DEFAULT|ALLOWED|BANNED` (any case) and integer prices are sent
 * parsed; anything else is sent as the raw string so the backend reports
 * INVALID_TERA_* for that row instead of the column silently not changing.
 * The backend types these keys loosely, so a bad value never 400s the batch.
 */
export function buildBulkUpsertEntries(rows: CsvTierRow[]): BulkUpsertEntryInput[] {
  return rows.map((row) => {
    const name = row.name.trim();
    const trimmedValue = row.pointValue.trim();
    const entry: BulkUpsertEntryInput = { name };

    if (trimmedValue !== '') {
      const parsed = Number(trimmedValue);
      if (Number.isInteger(parsed)) {
        entry.pointValue = parsed;
      }
    }

    if (row.teraEligibility !== undefined) {
      const cell = row.teraEligibility.trim();
      const upper = cell.toUpperCase();
      entry.teraEligibility =
        cell === '' ? null : TERA_ELIGIBILITY_VALUES.includes(upper) ? upper : cell;
    }

    if (row.teraPointValue !== undefined) {
      const cell = row.teraPointValue.trim();
      const parsed = Number(cell);
      entry.teraPointValue = cell === '' ? null : Number.isInteger(parsed) ? parsed : cell;
    }

    return entry;
  });
}

/**
 * Serializes the current tier list into CSV text (the inverse of import).
 * Header is `name,pointValue,teraEligibility,teraPointValue` (D-CSV-16 plus
 * the tera columns). Rows are sorted by pointValue descending, then Pokémon
 * name ascending (D-CSV-15). Unassigned entries (pointValue 0 or
 * null/undefined) are always written as a literal `0`, never a blank cell
 * (D-CSV-04) — this is what guarantees the CSV-06 round-trip never
 * re-triggers the D-CSV-03 blank-cell path. Tera cells are blank for DEFAULT
 * / no custom price, which re-import as a reset to that same value. Names
 * containing a comma, double-quote, or newline are CSV-quoted.
 */
export function generateExportRows(spData: SeasonPokemonInput[]): string {
  const escapeCsvField = (value: string): string => {
    if (/[",\n]/.test(value)) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  const dataRows = [...spData]
    .sort((a, b) => {
      const aPoint = a.pointValue || 0;
      const bPoint = b.pointValue || 0;
      if (bPoint !== aPoint) return bPoint - aPoint;
      const aName = a.pokemon?.name || '';
      const bName = b.pokemon?.name || '';
      return aName.localeCompare(bName);
    })
    .map((sp) => {
      const name = escapeCsvField(sp.pokemon?.name || '');
      const pointValue = sp.pointValue || 0;
      const teraEligibility =
        sp.teraEligibility && sp.teraEligibility !== 'DEFAULT' ? sp.teraEligibility : '';
      const teraPointValue = sp.teraPointValue == null ? '' : String(sp.teraPointValue);
      return `${name},${pointValue},${teraEligibility},${teraPointValue}`;
    });

  return ['name,pointValue,teraEligibility,teraPointValue', ...dataRows].join('\n');
}
