# Отчёт BOUT-003.2 — Tournament Persistence & API

## Задача
- ID: BOUT-003.2
- Статус: **READY_FOR_REVIEW**. Реальный источник остаётся **BLOCKED** (D-005/D-012 OPEN).
- Дата: 31.12.2026.
- Task MD / Issue: [docs/tasks/BOUT-003.2.md](https://github.com/boutstats/boutstats_docs/blob/task/bout-003.2-tournament-persistence-api/docs/tasks/BOUT-003.2.md), [docs Issue #9](https://github.com/boutstats/boutstats_docs/issues/9), [backend Issue #12](https://github.com/boutstats/boutstats_backend/issues/12). Предложение хранения и API: `docs/TOURNAMENT_CATALOG_STORAGE.md`.
- Версия контекста: docs main `8f3c3a5ce92567adf8034a23d320314e5bbe4880`; backend main `2ef34a8fe0a989fb8c48e8a6848a1a6afdbf4527`. Прочитаны README, AGENTS.md, DATABASE.md, DATA_CONTRACT.md, DATA_SOURCES.md, DECISIONS.md, ARCHITECTURE.md, QA.md, ROADMAP.md, GITHUB_WORKFLOW.md, BOUT-003.1, Prisma schema и существующий NestJS API.
- Целевые репозитории: backend и docs. Frontend не изменялся.
- Base commit / ветка: backend `2ef34a8fe0a989fb8c48e8a6848a1a6afdbf4527`, docs `8f3c3a5ce92567adf8034a23d320314e5bbe4880`, ветка `task/bout-003.2-tournament-persistence-api`. URL PR и head SHA указываются после публикации.

## Результат
- Цель и выполненная работа: подготовлен PROPOSED слой наблюдений каталога и реализованы in-memory репозиторий плюс изолированный синтетический API чтения. Использован существующий адаптер Native Fetch + Cheerio из BOUT-003.1. Prisma-схема и миграции не менялись. Наблюдения не преобразуются в `Tournament`. Реальный скрейпинг не выполнялся.
- Почему отдельный слой наблюдений: `Tournament.disciplineId` обязателен, каталог дисциплину не даёт; устойчивость Event ID не подтверждена; `ExternalTournamentIdentity` требует существующий `tournamentId`; у `Tournament` нет полей для `placementsUrl`, `catalogUrl`, `retrievedAt`, `dataKind` и конфликта метаданных. Отдельная БД не создавалась.
- Изменённые файлы и причины:
  - `src/catalog-observations/*` — интерфейс репозитория, in-memory реализация, импорт синтетики, query parser, demo gate и API.
  - `src/fixtures/usaw-catalog-api-pages.ts` — вымышленный HTML каталога для API.
  - `src/app.module.ts` — подключение `SyntheticCatalogModule`.
  - `test/synthetic-catalog.e2e-spec.ts` — HTTP-проверки списка, фильтров, ошибок и изоляции.
  - `README.md`, `.env.example` — маршрут и флаг demo-режима.
  - `docs/reports/BOUT-003.2.md` — этот отчёт.
  - docs repo: спецификация, `TOURNAMENT_CATALOG_STORAGE.md`, ROADMAP, DATABASE, README.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): Prisma schema/migrations, production PostgreSQL, frontend, live GET к USA Wrestling, Railway Scheduler/worker/очереди, зависимости npm, merge, deploy.

### Поведение репозитория

- Кандидат ключа: `(dataKind, source, tournamentExternalId)` — технический ключ, не ACCEPTED identity.
- Повтор с теми же метаданными — `duplicate`.
- Тот же кандидат и другие метаданные — `metadata-changed`; предыдущее наблюдение сохраняется, входящее пишется в конфликт.
- Одинаковое название и разные ID не объединяются.
- `synthetic-test-data` и `source-observation` хранятся раздельно.
- Автоматического преобразования в `Tournament` нет.

### API

`GET /api/synthetic/tournaments` доступен при `NODE_ENV=test` или `BOUTSTATS_SYNTHETIC_CATALOG_API=1`. По умолчанию вне этих режимов маршрут отвечает 404. HTTP-запрос не вызывает адаптер повторно: синтетический HTML загружается один раз при инициализации модуля через injected mock Fetch.

Пример ответа:

```json
{
  "dataKind": "synthetic-test-data",
  "label": "Synthetic Test Data",
  "items": [
    {
      "dataKind": "synthetic-test-data",
      "source": "usaw-results",
      "tournamentExternalId": "910000001",
      "tournamentName": "Synthetic Harbor Open",
      "eventDate": "2026-01-10",
      "resultsUrl": "https://www.usawmembership.com/usaw_results/910000001/results",
      "placementsUrl": "https://www.usawmembership.com/usaw_results/910000001/placements",
      "catalogUrl": "https://www.usawmembership.com/usaw_results",
      "retrievedAt": "ISO UTC datetime наблюдения"
    }
  ],
  "page": 1,
  "pageSize": 10,
  "total": 8,
  "sort": "eventDate",
  "order": "asc"
}
```

Поддержаны `q`, `dateFrom`, `dateTo`, `sort`, `order`, `page`, `pageSize`. Пустой поиск даёт `total: 0`. Некорректные параметры дают 400.

## Критерии приёмки

| Критерий | Статус | Доказательство |
|---|---|---|
| Сравнение хранения и PROPOSED схема без изменения Prisma | pass | docs `TOURNAMENT_CATALOG_STORAGE.md`; `src/prisma/contract.prisma` не менялся |
| In-memory репозиторий: DTO, повтор, конфликт, dataKind | pass | `in-memory-observation.repository.spec.ts` |
| Synthetic HTML → Fetch + Cheerio → DTO → repository → API | pass | `catalog-import.service.spec.ts`, e2e `GET /api/synthetic/tournaments` |
| Поиск, даты, сортировка, пагинация, пустой результат, invalid params | pass | unit query + e2e |
| Нет production PostgreSQL и USA Wrestling | pass | isolation env; spy `globalThis.fetch` = 0 на init и GET |
| Регрессии BOUT-003.1, BOUT-004, synthetic demo | pass | полный `npm test` и `npm run test:e2e` |
| Команды проверки | pass | см. таблицу ниже |
| Issue / PR | pass после публикации | backend #12, docs #9 |

## Проверки

Node.js v24.19.0, npm 11.17.0. Зависимости не устанавливались заново и не обновлялись. Проверки выполнялись с `NODE_ENV=test`, `BOUTSTATS_ISOLATE_DATABASE=1`, `DATABASE_URL=''`. Production-сервер и БД не использовались. Вывод npm содержит предупреждение окружения unknown env config `devdir`.

| Команда | Результат | Ограничения |
|---|---|---|
| npm test | exit 0, 15 files / 118 tests passed | synthetic, in-memory |
| npm run test:e2e | exit 0, 5 files / 11 tests passed | изолированная БД, без production |
| npm run typecheck | exit 0 | tsconfig.build.json |
| npm run lint | exit 0 | oxlint --type-aware src/ test/ |
| npm run build | exit 0 | Nest build |
| real GET / PostgreSQL / migration / deploy | not-run | заблокированы / вне scope |

## Зависимости / интеграция
- Фактические версии изменённых зависимостей: N/A, manifest и lockfile не менялись.
- Версия и источник согласованного внешнего артефакта ядра: N/A. Синтетический каталог не является рейтингом.
- Ограничения проверок единственной production БД: схема и данные production не читались и не изменялись. In-memory проверки не заменяют будущий SQL после согласованной миграции.

## Риски и follow-up
- Предложенные Prisma-модели не внедрены; durable storage реальных наблюдений не реализован.
- Технический ключ кандидата не является решением D-012.
- Live HTML и устойчивость Event ID не проверялись.
- D-005, D-012 остаются OPEN; D-017 соблюдён.
- Следующий шаг: независимый review. Согласование схемы — отдельное решение владельца. Не выполнять live pilot, миграции или merge до отдельного решения.

## Передача
Ветка `task/bout-003.2-tournament-persistence-api`. Issue: [backend #12](https://github.com/boutstats/boutstats_backend/issues/12), [docs #9](https://github.com/boutstats/boutstats_docs/issues/9). Актуальные URL PR и head SHA указываются после push. Merge/deploy не выполнялся. Секреты и персональные данные не включены.
