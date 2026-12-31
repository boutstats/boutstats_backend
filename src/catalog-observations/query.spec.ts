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
});
