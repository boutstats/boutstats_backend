# Отчёт BOUT-004 — backend

## Задача
- ID: BOUT-004
- Статус: READY_FOR_REVIEW
- Дата: 31.12.2026
- Task MD / Issue (ссылка): спецификация `docs/tasks/BOUT-004.md` в docs-репозитории. Issue docs: https://github.com/boutstats/boutstats_docs/issues/6. Issue backend: https://github.com/boutstats/boutstats_backend/issues/8. Контракт: `docs/RATING_ENGINE_CONTRACT.md`. Backend PR: https://github.com/boutstats/boutstats_backend/pull/9. Docs PR: https://github.com/boutstats/boutstats_docs/pull/7. Reviewed SHA backend: `77c4e8e9579d883fb8b68c544e59e441bb602cb9`. Reviewed SHA docs: `037145146e9ec4be51a6c37d2246e0d2524d8c8a`.
- Версия контекста: docs `main` `2339a15e1da9f08c01247ffa2baf6aafe258e669`; рабочая docs-ветка на момент review `037145146e9ec4be51a6c37d2246e0d2524d8c8a`. Backend base `53226ad283b49edd3707b0042dba4c2e8d99507f`. Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DECISIONS.md, GITHUB_WORKFLOW.md, REPORT_TEMPLATE.md, RATING_ENGINE_CONTRACT.md и BOUT-004.md.
- Целевой репозиторий (frontend/backend/docs; для cross-repo — все): backend и docs. Frontend не изменялся.
- Base commit / ветка: `53226ad283b49edd3707b0042dba4c2e8d99507f`, `main`. Рабочая ветка: `task/bout-004-rating-engine-contract`. URL PR и head SHA указываются после публикации.

## Результат
- Цель и выполненная работа: исправлены подтверждённые технические дефекты review BOUT-004 при сохранении архитектуры модуля. Выход теперь сверяется с входным snapshot и явно заданным ожидаемым набором результатов. Добавлены проверки уникальности дат истории и дат после cutoff. Неуспешный или незавершённый запуск больше не записывает опубликованный указатель. Синтетический mock-адаптер выдаёт уникальный `runId` на каждый запуск. Математическое ядро, формулы, RD, вероятности и backtest не реализовывались. Язык, transport и размещение ядра не выбирались. Prisma-схема не менялась. Production PostgreSQL не использовалась. Production-публикация рейтингов не реализовывалась.
- Изменённые файлы и причины:
  - `src/rating-engine/validate-output.ts` — контекстная проверка `athleteId`, полноты, истории и cutoff.
  - `src/rating-engine/output-context.ts` — сбор входного набора спортсменов snapshot.
  - `src/rating-engine/types.ts` — контекст технической проверки выхода.
  - `src/rating-engine/lifecycle.ts` — отказ без записи опубликованного указателя; передача ожидаемого набора.
  - `src/rating-engine/mock-adapter.ts` — уникальный синтетический `runId`.
  - `src/rating-engine/serialize.ts`, `synthetic-fixtures.ts`, `rating-engine.service.ts` — передача явного ожидаемого набора из трёх синтетических спортсменов.
  - `src/rating-engine/prisma-mapping.ts` — предварительное разделение внутреннего UUID и внешнего `runId`.
  - `src/rating-engine/contract.spec.ts`, `lifecycle.spec.ts`, `test/rating-engine.e2e-spec.ts` — регрессионные проверки review.
  - `docs/reports/BOUT-004.md` — этот отчёт.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): frontend, Prisma schema/migrations, production PostgreSQL, Railway, worker/очередь, реальный источник, зависимости npm, merge, deploy. Политика eligibility, полноты и пулов настоящего ядра не утверждалась. Правило фактической доступности результатов и timezone оставлено OPEN (D-010).

## Схема прохождения данных

```
Validated matches
  → Versioned data snapshot
  → Rating Engine Input
  → External Rating Engine / static mock adapter
  → Rating Engine Output
  → Technical Validation (snapshot membership, explicit expected set, history dates)
  → Storage / Publication hold (in-memory; failed run does not write the published pointer)
```

Mock-значения заданы заранее (`1111.11`, `1222.22`, `1333.33`) и помечены `SYNTHETIC MOCK RESPONSE. Values are fictional and were not calculated.` Синтетический ожидаемый набор: `SYN-ATH-001`, `SYN-ATH-002`, `SYN-ATH-003`.

## Критерии приёмки
| Критерий | Статус (pass/fail/not-run) | Доказательство |
|---|---|---|
| Подготовлены предварительные входной и выходной контракты | pass | `src/rating-engine/types.ts`; канонический текст в docs `RATING_ENGINE_CONTRACT.md` |
| Реализованы статические mock-ответы | pass | `synthetic-fixtures.ts`, `mock-adapter.ts`; значения не вычисляются |
| Проверены технические сценарии корректных и некорректных данных | pass | `contract.spec.ts`, `lifecycle.spec.ts`: snapshot mismatch, incomplete, timeout, failure, unexpected athleteId, partial expected set, missing completeness context, duplicate/late history dates, unique runId |
| Чужой snapshot и пустой результат отклоняются | pass | существующие сценарии `snapshot_mismatch` и `incomplete_output` сохранены |
| Неуспешный запуск не меняет опубликованный указатель | pass | `lifecycle.spec.ts`: предыдущий указатель сохраняется; запоздалый отказ не перезаписывает `NEWER-RUN` |
| Повторный успешный mock-run получает новый `runId` | pass | `contract.spec.ts` и `lifecycle.spec.ts`; `runId` не равен `snapshotId` |
| Подготовлено сопоставление с Prisma | pass | `prisma-mapping.ts`; схема не изменялась |
| Открытые решения явно обозначены | pass | D-001, D-002, D-006, D-007, D-008, D-009, D-010, D-011 остаются OPEN; контракт PROPOSED |
| Production PostgreSQL не использовалась | pass | тесты с `NODE_ENV=test` и `BOUTSTATS_ISOLATE_DATABASE=1` |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `npm test` | 9 files, 61 tests passed | Vitest; без production DB и без реального ядра |
| `npm run test:e2e` | 4 files, 7 tests passed | Synthetic mock run; HTTP API рейтингов не публикует mock |
| `npm run typecheck` | успешно, exit 0 | `tsc --noEmit -p tsconfig.build.json` |
| `npm run lint` | успешно, exit 0 | `oxlint --type-aware src/ test/` |
| `npm run build` | успешно | `nest build` |
| Production-публикация / SQL | not-run | запрещены задачей; in-memory hold не проверяет транзакции PostgreSQL |
| Реальное ядро | not-run | артефакт не передан |

## Зависимости / интеграция (если применимо)
- Фактические версии изменённых зависимостей: зависимости не менялись. Runtime проверок: Node.js v24.19.0, npm 11.17.0.
- Версия и источник согласованного внешнего артефакта ядра: N/A. Mock-ответы не являются рассчитанными рейтингами. Контракт `0.1.0-proposed`.
- Ограничения проверок единственной production БД: схема не читалась на запись и не изменялась. Сохранение опубликованного указателя проверено только in-memory.

## Сопоставление с Prisma и предложения
Изучены RatingRun, RatingHistory, CurrentRating, PublishedRatingVersion, PublishedRatingSnapshot. Основные соответствия: `snapshotId`, `algorithmVersion`, `params`, `diagnostics`, `status` → RatingRun; текущие `rating`/`rd`/`lastBoutDate`/`eligibility` → CurrentRating; история → RatingHistory; активный run → PublishedRatingVersion.

Предварительное правило идентификации, статус PROPOSED:
- `snapshotId` идентифицирует snapshot и может повторяться.
- `runId` идентифицирует один запуск и не равен `snapshotId`.
- Внутренний `RatingRun.id` (UUID) до согласования не считается автоматически равным внешнему `runId`.

Предложения без изменения схемы:
1. Добавить `RatingRun.contractVersion` и `RatingRun.dataVersion`.
2. Хранить внешний `runId` отдельно от внутреннего UUID либо явно согласовать их равенство.
3. Хранить состав snapshot: `matchId` + `recordVersion`.
4. `CurrentRating.eligibility` сейчас обязателен, политика eligibility OPEN.
5. Rank/tier/percentile не имеют колонок; D-007 OPEN.
6. Зафиксировать допустимые `RatingRun.status`.

## Риски и follow-up
- Непроверенные зоны и блокеры: реальное ядро не передано; transport не выбран; правила особых исходов, eligibility, полноты и пулов настоящего ядра не согласованы; SQL-атомарность публикации не проверялась; timezone и фактическая доступность результата остаются OPEN (D-010). Сравнение дат выхода с календарной датой `cutoffAt` не закрывает D-010.
- Без явно заданного ожидаемого набора полнота успешного ответа не считается подтверждённой. Для настоящего ядра этот набор должен быть согласован отдельно.
- In-memory hold не моделирует конкурентную SQL-публикацию. Исправление только запрещает неуспешному запуску записывать указатель.
- Решения, требующие согласования: D-001, D-002, D-006, D-007, D-008, D-009, D-010, D-011; обязательность RD/истории/прогнозов; формат поставки ядра; сопоставление внутреннего и внешнего `runId`.
- Следующий шаг: повторный review владельца и ChatGPT по новым head SHA. Контракт не считать ACCEPTED.

## Передача
Ветка `task/bout-004-rating-engine-contract`. Issue: https://github.com/boutstats/boutstats_backend/issues/8. PR: https://github.com/boutstats/boutstats_backend/pull/9. URL PR и head SHA — в ответе после push. Merge не выполнялся. Секреты и персональные данные не включены.
