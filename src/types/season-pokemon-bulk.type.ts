// Mirror of backend DTOs (draftmons-backend/src/dtos/season-pokemon-bulk.dto.ts)

export enum BulkUpsertErrorCode {
  POKEMON_NOT_FOUND = 'POKEMON_NOT_FOUND',
  INVALID_POINT_VALUE = 'INVALID_POINT_VALUE',
  INVALID_TERA_ELIGIBILITY = 'INVALID_TERA_ELIGIBILITY',
  INVALID_TERA_POINT_VALUE = 'INVALID_TERA_POINT_VALUE',
}

export enum BulkUpsertEntryStatus {
  SUCCESS = 'success',
  FAILURE = 'failure',
}

export interface BulkUpsertEntryInput {
  name: string;
  pointValue?: number;
  // Tera columns: key absent = leave untouched, null = reset. An unparseable
  // CSV cell is sent as the raw string so the server reports INVALID_TERA_*.
  teraEligibility?: string | null;
  teraPointValue?: number | string | null;
}

export interface BulkUpsertInput {
  seasonId: number;
  entries: BulkUpsertEntryInput[];
}

export interface BulkUpsertEntryResult {
  name: string;
  pointValue: number | undefined;
  teraEligibility?: string | null;
  teraPointValue?: number | string | null;
  status: BulkUpsertEntryStatus;
  code?: BulkUpsertErrorCode;
  message?: string;
}
