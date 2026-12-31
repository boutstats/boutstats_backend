# Отчёт BOUT-002 — backend

## Задача
- ID: BOUT-002
- Статус: READY_FOR_REVIEW
- Дата: 31.12.2026
- Task MD / Issue (ссылка): спецификация готовится в docs PR ветки `task/bout-002-data-contract`. Issue backend: https://github.com/boutstats/boutstats_backend/issues/6. Issue docs: https://github.com/boutstats/boutstats_docs/issues/2. Связанные материалы: [BOUT-001](https://github.com/boutstats/boutstats_docs/blob/a2b2ce10f77850a54fb1aae52119ae7103c313b3/docs/tasks/BOUT-001.md), отчёты [BOUT-001.1](https://github.com/boutstats/boutstats_backend/blob/00bb45146dadbb224a23cb16fc5ef804d89d2d9f/docs/reports/BOUT-001.1.md) и [BOUT-001.2](https://github.com/boutstats/boutstats_backend/blob/00bb45146dadbb224a23cb16fc5ef804d89d2d9f/docs/reports/BOUT-001.2.md). Исходный отчёт исследования BOUT-001 в репозиториях отсутствует.
- Версия контекста: commit SHA документации `a2b2ce10f77850a54fb1aae52119ae7103c313b3` (`origin/main` boutstats_docs). Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DATA_SOURCES.md, DATABASE.md, ARCHITECTURE.md, REQUIREMENTS.md, DECISIONS.md, QA.md, GITHUB_WORKFLOW.md, REPORT_TEMPLATE.md, BOUT-001.md.
- Целевой репозиторий (frontend/backend/docs; для cross-repo — все): backend и docs. Frontend не изменялся.
- Base commit / ветка: `00bb45146dadbb224a23cb16fc5ef804d89d2d9f`, `main`. Рабочая ветка: `task/bout-002-data-contract`. URL PR и head SHA указываются после публикации.

## Результат
- Цель и выполненная работа: подготовлен предварительный канонический контракт `0.1.0-proposed` и минимальная синтетическая реализация нормализации, валидации, карантина и безопасной дедупликации. Существующий Synthetic ingestion demo, extractor, in-memory store демо и frontend API не переписывались. Prisma-схема не менялась. Реальные запросы к USA Wrestling не выполнялись.
- Анализ текущей реализации:
  - `RawBoutFields` / `NormalizedBout` покрывают синтетические HTML-поля: boutId, tournament, eventDate, имена, клубы, athlete source id, winner, method, weightClass, pageUrl, contentHash.
  - Не хватает дисциплины, возрастной категории, tournament external ID, outcome, единиц веса, resultAvailableAt, retrievedAt, importRunId и явного разделения RAW / Normalized / Validated / Quarantine.
  - Текущий store идентифицирует схватку по `boutId` и обнаруживает исправление по hash, включая winner. Это приемлемо для demo, но hash не должен становиться ключом идентичности.
  - Текущий extractor помещает в ambiguous одинаковое имя без source ID при разных клубах или отсутствии клуба. Контракт `0.1.0-proposed` строже: без athlete external ID запись не становится Validated.
  - Исходный отчёт BOUT-001 недоступен, поэтому поля USA Wrestling не моделировались как подтверждённый факт.
- Изменённые файлы и причины:
  - `src/contract/*` — версия контракта, типы слоёв, словари-alias, нормализация, валидация, идентичность, hash, in-memory store, pipeline, адаптер из текущего synthetic NormalizedBout, таблица соответствия Prisma.
  - `src/fixtures/canonical-bouts.ts` — синтетические RAW-записи для новых сценариев.
  - `src/contract/pipeline.spec.ts` — unit-тесты контракта.
  - `docs/reports/BOUT-002.md` — этот отчёт.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): frontend, Prisma schema/migrations, production PostgreSQL, Railway, cron/worker/очереди, реальный источник, зависимости npm, merge, deploy.

## Схема прохождения данных

```
Synthetic RAW / будущий разрешённый адаптер
  → Normalized (trim, даты, вес, alias; неизвестное остаётся unknown)
  → Validated  → in-memory identity store (insert / duplicate / correction)
  → Quarantine → ручная проверка, без автоматического merge
```

Стабильная идентичность схватки: `source::bout::externalBoutId`. Победитель и hash в ключ не входят. Идентичность спортсмена: `source::athlete::externalId`. Без ID — карантин.

## Критерии приёмки
| Критерий | Статус (pass/fail/not-run) | Доказательство |
|---|---|---|
| Подготовлен документированный версионированный контракт | pass | `0.1.0-proposed` в `src/contract/version.ts` и docs `DATA_CONTRACT.md` |
| Таблица соответствия source → canonical → Prisma | pass | `src/contract/prisma-mapping.ts` и DATA_CONTRACT.md |
| Подтверждённые поля отделены от UNKNOWN | pass | USAW-поля помечены UNKNOWN; синтетический HTML отделён от канонического Validated |
| Технические проверки на синтетических данных | pass | `src/contract/pipeline.spec.ts`, 13 новых тестов |
| Повторный импорт не создаёт дублей | pass | reimport: inserted=1, duplicates=1, size=1 |
| Неоднозначные спортсмены не объединяются автоматически | pass | разные ID сохраняются раздельно; отсутствие ID → карантин |
| Исправления результатов отслеживаются | pass | winner correction → version 2, revision previousWinner/nextWinner |
| Существующий synthetic demo сохраняет счётчики | pass | e2e: storedCount=3, duplicates=3, corrections=1, incomplete=1, ambiguous=2, status=stopped |
| Production PostgreSQL не использовалась | pass | тесты с `NODE_ENV=test` и `BOUTSTATS_ISOLATE_DATABASE=1`; схема не менялась |
| Будущие изменения схемы и OPEN-решения документированы | pass | раздел предложений в DATA_CONTRACT.md и ниже |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `npm test` | 6 files, 33 tests passed | Vitest; без реальной сети источника и без production DB |
| `npm run test:e2e` | 2 files, 5 tests passed | Synthetic demo counters unchanged |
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

Предложения не внедрялись. Любая миграция требует отдельного согласования.

## Неизвестные поля реального источника
Все прикладные поля USA Wrestling остаются UNKNOWN: внешний ID схватки, турнира и спортсмена, дата, дисциплина, возраст/вес, клубы, победитель, исход, способ, URL результата, дата доступности, признаки исправления. Подтверждены только локальные синтетические HTML-fixtures BOUT-001.1.

## Решения, требующие согласования
- D-005, D-012, D-006, D-001 остаются OPEN.
- Обязательность athlete external ID, method, age division и явной единицы веса в Validated — PROPOSED.
- Словари alias — технические синтетические, не словарь USA Wrestling.
- Нужно ли расширять HTML Synthetic demo новыми полями контракта.
- Конвертация kg↔lb не выполнялась и не предлагается как скрытое правило.

## Риски и follow-up
- Непроверенные зоны и блокеры: реальный источник не исследовался. Контракт нельзя считать готовым адаптером USA Wrestling. SQL-уникальность не проверялась на PostgreSQL. D-005/D-012 блокируют реальный импорт.
- Следующий шаг: review владельца и ChatGPT; затем отдельно согласовать identity threshold, словари исходов и необходимость изменения Prisma. Реальный ingestion не начинать до разрешений.

## Передача
Ветка `task/bout-002-data-contract`. Issue: https://github.com/boutstats/boutstats_backend/issues/6. URL PR и head SHA — в ответе после push. Merge не выполнялся. Секреты и персональные данные не включены.
