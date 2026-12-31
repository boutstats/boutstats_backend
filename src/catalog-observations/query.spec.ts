import { BadRequestException } from '@nestjs/common';
import { parseCatalogObservationQuery } from './query.js';

describe('parseCatalogObservationQuery', () => {
  it('applies defaults for the synthetic catalog list', () => {
    expect(parseCatalogObservationQuery({})).toEqual({
      dataKind: 'synthetic-test-data',
      q: undefined,
      dateFrom: undefined,
      dateTo: undefined,
      sort: 'eventDate',
      order: 'asc',
      page: 1,
      pageSize: 10,
    });
  });

  it('rejects invalid dates, ranges, sort, order, and pagination', () => {
    expect(() =>
      parseCatalogObservationQuery({ dateFrom: '2026-02-30' }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCatalogObservationQuery({
        dateFrom: '2026-03-01',
        dateTo: '2026-02-01',
      }),
    ).toThrow(BadRequestException);
    expect(() => parseCatalogObservationQuery({ sort: 'name' })).toThrow(
      BadRequestException,
    );
    expect(() => parseCatalogObservationQuery({ order: 'up' })).toThrow(
      BadRequestException,
    );
    expect(() => parseCatalogObservationQuery({ page: '0' })).toThrow(
      BadRequestException,
    );
    expect(() => parseCatalogObservationQuery({ pageSize: '26' })).toThrow(
      BadRequestException,
    );
  });

  it('rejects unsafe integers, overflow, and unsafe page offsets', () => {
    expect(() =>
      parseCatalogObservationQuery({ page: '9007199254740993' }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCatalogObservationQuery({ page: `1${'0'.repeat(400)}` }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCatalogObservationQuery({
        page: String(Number.MAX_SAFE_INTEGER),
        pageSize: '10',
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      parseCatalogObservationQuery({ pageSize: '9007199254740993' }),
    ).toThrow(BadRequestException);
  });

  it('accepts a safe page that may be beyond the current result set', () => {
    expect(parseCatalogObservationQuery({ page: '99', pageSize: '10' })).toEqual(
      expect.objectContaining({
        page: 99,
        pageSize: 10,
      }),
    );
  });
});
