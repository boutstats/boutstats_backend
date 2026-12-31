# Отчёт BOUT-002 — backend

## Задача
- ID: BOUT-002
- Статус: READY_FOR_REVIEW
- Дата: 31.12.2026
- Task MD / Issue (ссылка): спецификация в docs PR ветки `task/bout-002-data-contract`. Issue backend: https://github.com/boutstats/boutstats_backend/issues/6. Issue docs: https://github.com/boutstats/boutstats_docs/issues/2. Связанные PR: https://github.com/boutstats/boutstats_backend/pull/7 и https://github.com/boutstats/boutstats_docs/pull/3. Предыдущий review SHA backend: `64776d9451cdf7165092127241e25b179b844d6e`. Связанные материалы: [BOUT-001](https://github.com/boutstats/boutstats_docs/blob/a2b2ce10f77850a54fb1aae52119ae7103c313b3/docs/tasks/BOUT-001.md), отчёты [BOUT-001.1](https://github.com/boutstats/boutstats_backend/blob/00bb45146dadbb224a23cb16fc5ef804d89d2d9f/docs/reports/BOUT-001.1.md) и [BOUT-001.2](https://github.com/boutstats/boutstats_backend/blob/00bb45146dadbb224a23cb16fc5ef804d89d2d9f/docs/reports/BOUT-001.2.md). Исходный отчёт исследования BOUT-001 в репозиториях отсутствует.
- Версия контекста: reviewed docs SHA `75cb3da8330e338d2b1f11732da304d1acf4e25d`; исходная `origin/main` docs `a2b2ce10f77850a54fb1aae52119ae7103c313b3`. Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DECISIONS.md, GITHUB_WORKFLOW.md, DATA_CONTRACT.md, BOUT-002.md, QA.md, REPORT_TEMPLATE.md.
- Целевой репозиторий (frontend/backend/docs; для cross-repo — все): backend и docs. Frontend не изменялся.
- Base commit / ветка: `00bb45146dadbb224a23cb16fc5ef804d89d2d9f`, `main`. Рабочая ветка: `task/bout-002-data-contract`. URL PR и head SHA указываются после публикации.

## Результат
- Цель и выполненная работа: исправлены подтверждённые дефекты независимого review BOUT-002 без переписывания архитектуры. Контракт `0.1.0-proposed` сохраняет слои RAW → Normalized → Validated / Quarantine. Существующий Synthetic ingestion demo, frontend API, Prisma-схема и зависимости не менялись. Реальные запросы к USA Wrestling и production PostgreSQL не выполнялись.
- Исправления review:
  1. Победитель определяется по `winnerExternalId`, если ID доступен. Имя допускается только при однозначном совпадении ровно с одним участником. Одинаковые имена без ID победителя → `ambiguous_winner`.
  2. Повтор с тем же `externalBoutId` и другими ID участников → `bout_identity_conflict`. Принятая запись сохраняется. Смена победителя при тех же участниках остаётся correction.
  3. `contentHash` использует канонические `weightClass.value`/`unit` и identity участников/победителя. RAW `106 lb`/`106 lbs`, `sourceUrl`, клубы, `retrievedAt` и `importRunId` не создают новую версию.
  4. Принятая запись импортируется только в существующий активный ImportRun того же `source`. `ImportSummary` сверяется с приращением счётчиков ImportRun, включая повтор после `failed`.
  5. Карантин для `0 lb`, бесконечного веса, некорректного URL, календарно несуществующей datetime и унаследованных ключей alias-словаря. Дата не сдвигается скрыто. Спортивные диапазоны веса не вводились.
  6. Добавлен ограниченный e2e: Synthetic HTML → Fetch + Cheerio → RAW → Normalized → Validated / Quarantine → CanonicalInMemoryStore.
- Изменённые файлы и причины:
  - `src/contract/*` — идентичность победителя, конфликт схватки, hash, ImportRun, строгая валидация, HTML-адаптер канонического pipeline.
  - `src/fixtures/canonical-bouts.ts`, `src/fixtures/canonical-pages.ts`, `src/fixtures/canonical-fixture-server.ts` — синтетические RAW и HTML fixtures.
  - `src/contract/pipeline.spec.ts`, `src/contract/review-fixes.spec.ts`, `test/canonical-pipeline.e2e-spec.ts` — регрессии review и сквозной тест.
  - `docs/reports/BOUT-002.md` — этот отчёт.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): frontend, Prisma schema/migrations, production PostgreSQL, Railway, cron/worker/очереди, реальный источник, зависимости npm, merge, deploy.

## Схема прохождения данных

```
Synthetic HTML / RAW
  → Fetch + Cheerio
  → Normalized (trim, даты, вес, alias; неизвестное остаётся unknown)
  → Validated  → in-memory identity store (insert / duplicate / correction)
  → Quarantine → ручная проверка, без автоматического merge и без перезаписи конфликта идентичности
```

Стабильная идентичность схватки: `source::bout::externalBoutId`. Победитель и hash в ключ не входят. Идентичность спортсмена: `source::athlete::externalId`. Победитель: `winnerExternalId`, иначе однозначное имя.

## Критерии приёмки
| Критерий | Статус (pass/fail/not-run) | Доказательство |
|---|---|---|
| Подготовлен документированный версионированный контракт | pass | `0.1.0-proposed`; синхронизация с docs DATA_CONTRACT.md в связанном PR |
| Таблица соответствия source → canonical → Prisma | pass | `src/contract/prisma-mapping.ts` включает winnerExternalId |
| Подтверждённые поля отделены от UNKNOWN | pass | USAW-поля остаются UNKNOWN; HTML-атрибуты канонического pipeline помечены синтетическими |
| Технические проверки на синтетических данных | pass | `pipeline.spec.ts`, `review-fixes.spec.ts`, e2e pipeline |
| Повторный импорт не создаёт дублей | pass | unit reimport и HTML `106 lbs` → duplicate, version=1 |
| Неоднозначные спортсмены не объединяются автоматически | pass | разные ID сохраняются раздельно; одинаковые имена без winner ID → карантин |
| Исправления результатов отслеживаются | pass | winner correction → version 2; конфликт участников не считается correction |
| Существующий synthetic demo сохраняет счётчики | pass | e2e: storedCount=3, duplicates=3, corrections=1, incomplete=1, ambiguous=2, status=stopped |
| Production PostgreSQL не использовалась | pass | тесты с `NODE_ENV=test` и `BOUTSTATS_ISOLATE_DATABASE=1`; схема не менялась |
| Будущие изменения схемы и OPEN-решения документированы | pass | DATA_CONTRACT.md и раздел ниже |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `npm test` | 7 files, 44 tests passed | Vitest; без реальной сети источника и без production DB |
| `npm run test:e2e` | 3 files, 6 tests passed | Synthetic demo counters unchanged; добавлен canonical HTML pipeline |
| `npm run typecheck` | успешно, exit 0 | `tsc --noEmit -p tsconfig.build.json` |
| `npm run lint` | успешно, exit 0 | `oxlint --type-aware src/ test/` |
| `npm run build` | успешно | `nest build` |
| Запросы к `https://www.usawmembership.com/usaw_results` | not-run | запрещены задачей |
| Проверка реальной структуры USA Wrestling | not-run | исходный отчёт BOUT-001 отсутствует; поля UNKNOWN |
| SQL/Prisma migration | not-run | изменение схемы запрещено |

## Зависимости / интеграция (если применимо)
- Фактические версии изменённых зависимостей: зависимости не менялись. Runtime проверок: Node.js v24.19.0, npm 11.17.0.
- Версия и источник согласованного внешнего артефакта ядра: N/A. Mock/synthetic ответы не являются рассчитанными рейтингами.
- Ограничения проверок единственной production БД: схема production не читалась и не изменялась. Канонический store — in-memory. Синтетические записи в PostgreSQL не сохранялись.

## Недостатки текущей Prisma-схемы
1. У `Match` нет устойчивого внешнего ключа; `MatchRevision.externalKey` nullable и не уникален в рамках source.
2. `MatchRevision` хранит version/provenance, но не снимок winner/method/outcome/hash/raw payload, поэтому историю исправления нельзя полностью восстановить.
3. У `WeightClass` нет единицы измерения.
4. У `Athlete` нет `displayName`; разбор на givenName/familyName нельзя угадывать.
5. `Club.name` не уникален; периоды `AthleteClub` не ограничены exclusion-правилом.
6. `ReviewItem` не связан с `ImportRun` и не хранит raw payload / contractVersion.
7. Нет `retrievedAt` на уровне наблюдения.
8. `Match` не хранит source и sourceUrl.
9. Победитель в Prisma задаётся через `Match.winnerAthleteId`; отдельного внешнего winner ID нет, сопоставление идёт через `ExternalAthleteIdentity`.

Предложения не внедрялись. Любая миграция требует отдельного согласования.

## Неизвестные поля реального источника
Все прикладные поля USA Wrestling остаются UNKNOWN: внешний ID схватки, турнира, спортсмена и победителя, дата, дисциплина, возраст/вес, клубы, исход, способ, URL результата, дата доступности, признаки исправления. Подтверждены только локальные синтетические HTML-fixtures.

## Решения, требующие согласования
- D-005, D-012, D-006, D-001 остаются OPEN.
- Обязательность athlete external ID, method, age division и явной единицы веса в Validated — PROPOSED.
- Правило winnerExternalId / однозначного имени — PROPOSED.
- Словари alias — технические синтетические, не словарь USA Wrestling.
- Нужно ли расширять HTML Synthetic demo новыми полями контракта.
- Конвертация kg↔lb не выполнялась и не предлагается как скрытое правило.

## Риски и follow-up
- Непроверенные зоны и блокеры: реальный источник не исследовался. Контракт нельзя считать готовым адаптером USA Wrestling. SQL-уникальность не проверялась на PostgreSQL. D-005/D-012 блокируют реальный импорт. In-memory ImportRun не проверяет SQL-транзакции.
- Остаточный риск: имя победителя без ID остаётся допустимым только при уникальном совпадении; для реального источника устойчивость ID UNKNOWN.
- Следующий шаг: повторный review владельца и ChatGPT по новым SHA; затем отдельно согласовать identity threshold, словари исходов и необходимость изменения Prisma. Реальный ingestion не начинать до разрешений.

## Передача
Ветка `task/bout-002-data-contract`. Issue: https://github.com/boutstats/boutstats_backend/issues/6. URL PR и head SHA — в ответе после push. Merge не выполнялся. Секреты и персональные данные не включены.
