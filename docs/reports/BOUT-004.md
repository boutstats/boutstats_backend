# Отчёт BOUT-004 — backend

## Задача
- ID: BOUT-004
- Статус: READY_FOR_REVIEW
- Дата: 31.12.2026
- Task MD / Issue (ссылка): спецификация `docs/tasks/BOUT-004.md` в docs-репозитории. Issue docs: https://github.com/boutstats/boutstats_docs/issues/6. Issue backend: https://github.com/boutstats/boutstats_backend/issues/8. Контракт: `docs/RATING_ENGINE_CONTRACT.md`. Дополнительный контекст BOUT-003: https://github.com/boutstats/boutstats_docs/pull/5, SHA `5181a9723bc466af416c1181122185bc41ce2ee1`.
- Версия контекста: docs `2339a15e1da9f08c01247ffa2baf6aafe258e669`; backend base `53226ad283b49edd3707b0042dba4c2e8d99507f`. Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DECISIONS.md, GITHUB_WORKFLOW.md, RATING_MODEL.md, DATA_CONTRACT.md, DATABASE.md, REQUIREMENTS.md, ARCHITECTURE.md, QA.md, REPORT_TEMPLATE.md и Prisma-схема `src/prisma/contract.prisma`.
- Целевой репозиторий (frontend/backend/docs; для cross-repo — все): backend и docs. Frontend не изменялся.
- Base commit / ветка: `53226ad283b49edd3707b0042dba4c2e8d99507f`, `main`. Рабочая ветка: `task/bout-004-rating-engine-contract`. URL PR и head SHA указываются после публикации.

## Результат
- Цель и выполненная работа: подготовлен предварительный транспортонезависимый контракт взаимодействия backend с внешним рейтинговым ядром и минимальный модуль технической проверки. Реализованы TypeScript-интерфейсы, валидация входа и выхода, сериализация синтетических данных, интерфейс адаптера, статические mock-ответы и unit-тесты. Математическое ядро, формулы, RD, вероятности и backtest не реализовывались. Язык, transport и размещение ядра не выбирались. Prisma-схема не менялась. Production PostgreSQL не использовалась. Production-публикация рейтингов не реализовывалась.
- Изменённые файлы и причины:
  - `src/rating-engine/*` — контракт, валидация, mock-адаптер, lifecycle отказа и сопоставление с Prisma.
  - `src/app.module.ts` — подключение `RatingEngineModule` без HTTP-публикации рейтингов.
  - `test/rating-engine.e2e-spec.ts` — проверка синтетического mock-run в изолированном Nest-приложении.
  - `README.md` — указание, что mock не является рассчитанным рейтингом.
  - `docs/reports/BOUT-004.md` — этот отчёт.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): frontend, Prisma schema/migrations, production PostgreSQL, Railway, worker/очередь, реальный источник, зависимости npm, merge, deploy.

## Схема прохождения данных

```
Validated matches
  → Versioned data snapshot
  → Rating Engine Input
  → External Rating Engine / static mock adapter
  → Rating Engine Output
  → Technical Validation
  → Storage / Publication hold (in-memory; production publication not implemented)
```

Mock-значения заданы заранее (`1111.11`, `1222.22`, `1333.33`) и помечены `SYNTHETIC MOCK RESPONSE. Values are fictional and were not calculated.`

## Критерии приёмки
| Критерий | Статус (pass/fail/not-run) | Доказательство |
|---|---|---|
| Подготовлены предварительные входной и выходной контракты | pass | `src/rating-engine/types.ts`; канонический текст в docs `RATING_ENGINE_CONTRACT.md` |
| Реализованы статические mock-ответы | pass | `synthetic-fixtures.ts`, `mock-adapter.ts` |
| Проверены технические сценарии корректных и некорректных данных | pass | `contract.spec.ts`, `lifecycle.spec.ts`: дубли, чужой победитель, cutoff, версия, snapshot mismatch, incomplete, timeout, failure |
| Подготовлено сопоставление с Prisma | pass | `prisma-mapping.ts`; схема не изменялась |
| Перечень вопросов для математического разработчика | pass | раздел handoff в docs `RATING_ENGINE_CONTRACT.md` |
| Открытые решения явно обозначены | pass | D-001, D-002, D-006, D-007, D-008, D-009, D-010, D-011 остаются OPEN; контракт PROPOSED |
| Production PostgreSQL не использовалась | pass | тесты с `NODE_ENV=test` и `BOUTSTATS_ISOLATE_DATABASE=1` |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `npm test` | 9 files, 55 tests passed | Vitest; без production DB и без реального ядра |
| `npm run test:e2e` | 4 files, 7 tests passed | Добавлен synthetic mock run; HTTP API рейтингов не публикует mock |
| `npm run typecheck` | успешно, exit 0 | `tsc --noEmit -p tsconfig.build.json` |
| `npm run lint` | успешно, exit 0 | `oxlint --type-aware src/ test/` |
| `npm run build` | успешно | `nest build` |
| Production-публикация / SQL | not-run | запрещены задачей; in-memory hold не проверяет транзакции PostgreSQL |
| Реальное ядро | not-run | артефакт не передан |

## Зависимости / интеграция (если применимо)
- Фактические версии изменённых зависимостей: зависимости не менялись. Runtime проверок: Node.js v24.19.0, npm 11.17.0.
- Версия и источник согласованного внешнего артефакта ядра: N/A. Mock-ответы не являются рассчитанными рейтингами. Контракт `0.1.0-proposed`.
- Ограничения проверок единственной production БД: схема не читалась на запись и не изменялась. Сохранение предыдущего опубликованного указателя проверено только in-memory.

## Сопоставление с Prisma и предложения
Изучены RatingRun, RatingHistory, CurrentRating, PublishedRatingVersion, PublishedRatingSnapshot. Основные соответствия: `snapshotId`, `algorithmVersion`, `params`, `diagnostics`, `status` → RatingRun; текущие `rating`/`rd`/`lastBoutDate`/`eligibility` → CurrentRating; история → RatingHistory; активный run → PublishedRatingVersion.

Предложения без изменения схемы:
1. Добавить `RatingRun.contractVersion` и `RatingRun.dataVersion`.
2. Согласовать, является ли `RatingRun.id` внешним `runId` ядра.
3. Хранить состав snapshot: `matchId` + `recordVersion`.
4. `CurrentRating.eligibility` сейчас обязателен, политика eligibility OPEN.
5. Rank/tier/percentile не имеют колонок; D-007 OPEN.
6. Зафиксировать допустимые `RatingRun.status`.

## Риски и follow-up
- Непроверенные зоны и блокеры: реальное ядро не передано; transport не выбран; правила особых исходов и eligibility не согласованы; SQL-атомарность публикации не проверялась; BOUT-003 не влит в docs `main` на момент старта, реальный импорт остаётся BLOCKED.
- Решения, требующие согласования: D-001, D-002, D-006, D-007, D-008, D-009, D-010, D-011; обязательность RD/истории/прогнозов; формат поставки ядра.
- Следующий шаг: review владельца и ChatGPT; затем handoff вопросов математическому разработчику. Контракт не считать ACCEPTED.

## Передача
Ветка `task/bout-004-rating-engine-contract`. Issue: https://github.com/boutstats/boutstats_backend/issues/8. URL PR и head SHA — в ответе после push. Merge не выполнялся. Секреты и персональные данные не включены.
