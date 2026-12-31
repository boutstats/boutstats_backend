import { BadRequestException } from '@nestjs/common';
import { isIsoCalendarDate } from './iso-date.js';
import type {
  CatalogObservationQuery,
  CatalogSortField,
  CatalogSortOrder,
} from './observation.types.js';

export const CATALOG_DEFAULT_PAGE = 1;
export const CATALOG_DEFAULT_PAGE_SIZE = 10;
export const CATALOG_MAX_PAGE_SIZE = 25;
export const CATALOG_MAX_QUERY_LENGTH = 100;

const SORT_FIELDS = new Set<CatalogSortField>(['eventDate', 'tournamentName']);
const SORT_ORDERS = new Set<CatalogSortOrder>(['asc', 'desc']);

function readSingle(
  value: string | string[] | undefined,
  name: string,
): string | undefined {
  if (value === undefined) return undefined;
  if (Array.isArray(value)) {
    throw new BadRequestException(
      `Query parameter ${name} must be a single value`,
    );
  }
  return value;
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  name: string,
  maximum?: number,
): number {
  if (raw === undefined || raw === '') return fallback;
  if (!/^[1-9]\d*$/.test(raw)) {
    throw new BadRequestException(
      `Query parameter ${name} must be a positive integer`,
    );
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new BadRequestException(
      `Query parameter ${name} must be a safe positive integer`,
    );
  }
  if (maximum !== undefined && parsed > maximum) {
    throw new BadRequestException(
      `Query parameter ${name} must be between 1 and ${maximum}`,
    );
  }
  return parsed;
}

function assertSafePageOffset(page: number, pageSize: number): void {
  const offset = (page - 1) * pageSize;
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new BadRequestException(
      'Query parameters page and pageSize produce an unsafe offset',
    );
  }
}

export function parseCatalogObservationQuery(
  raw: Record<string, string | string[] | undefined>,
): CatalogObservationQuery {
  const qRaw = readSingle(raw.q, 'q')?.trim();
  if (qRaw && qRaw.length > CATALOG_MAX_QUERY_LENGTH) {
    throw new BadRequestException(
      `Query parameter q must be at most ${CATALOG_MAX_QUERY_LENGTH} characters`,
    );
  }

  const dateFrom = readSingle(raw.dateFrom, 'dateFrom');
  const dateTo = readSingle(raw.dateTo, 'dateTo');
  if (
    dateFrom !== undefined &&
    dateFrom !== '' &&
    !isIsoCalendarDate(dateFrom)
  ) {
    throw new BadRequestException(
      'Query parameter dateFrom must be YYYY-MM-DD',
    );
  }
  if (dateTo !== undefined && dateTo !== '' && !isIsoCalendarDate(dateTo)) {
    throw new BadRequestException('Query parameter dateTo must be YYYY-MM-DD');
  }
  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw new BadRequestException(
      'Query parameter dateFrom must not be after dateTo',
    );
  }

  const sortRaw = readSingle(raw.sort, 'sort') ?? 'eventDate';
  if (!SORT_FIELDS.has(sortRaw as CatalogSortField)) {
    throw new BadRequestException(
      'Query parameter sort must be eventDate or tournamentName',
    );
  }

  const orderRaw = readSingle(raw.order, 'order') ?? 'asc';
  if (!SORT_ORDERS.has(orderRaw as CatalogSortOrder)) {
    throw new BadRequestException('Query parameter order must be asc or desc');
  }

  const page = parsePositiveInt(
    readSingle(raw.page, 'page'),
    CATALOG_DEFAULT_PAGE,
    'page',
  );
  const pageSize = parsePositiveInt(
    readSingle(raw.pageSize, 'pageSize'),
    CATALOG_DEFAULT_PAGE_SIZE,
    'pageSize',
    CATALOG_MAX_PAGE_SIZE,
  );
  assertSafePageOffset(page, pageSize);

  return {
    dataKind: 'synthetic-test-data',
    q: qRaw ? qRaw : undefined,
    dateFrom: dateFrom ? dateFrom : undefined,
    dateTo: dateTo ? dateTo : undefined,
    sort: sortRaw as CatalogSortField,
    order: orderRaw as CatalogSortOrder,
    page,
    pageSize,
  };
}
