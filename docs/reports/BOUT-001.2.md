# Отчёт BOUT-001.2 — backend

## Задача
- ID: BOUT-001.2
- Статус: READY_FOR_REVIEW
- Дата: 30.12.2026
- Task MD / Issue (ссылка): отдельный task MD `BOUT-001.2` в `boutstats_docs` на момент работы отсутствует. Использовано поручение владельца «BOUT-001.2 — исправления по результатам Code Review». Issue: https://github.com/boutstats/boutstats_backend/issues/4. PR: https://github.com/boutstats/boutstats_backend/pull/5. Reviewed SHA: `865403eb6c8b0a87f1f2f156f2a718385f190ba4`. Связанные материалы: [BOUT-001](https://github.com/boutstats/boutstats_docs/blob/a2b2ce10f77850a54fb1aae52119ae7103c313b3/docs/tasks/BOUT-001.md), отчёт [BOUT-001.1](https://github.com/boutstats/boutstats_backend/blob/main/docs/reports/BOUT-001.1.md).
- Версия контекста: commit SHA документации `a2b2ce10f77850a54fb1aae52119ae7103c313b3` (`origin/main` boutstats_docs). Локальный clone docs на момент чтения был на `f5c0b72e994e3a51063209d1b6f8d91099c4072a` (`task/bout-000`); каноническая ревизия сверена с `origin/main`. Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DECISIONS.md, GITHUB_WORKFLOW.md, QA.md, REPORT_TEMPLATE.md, BOUT-001.md.
- Целевой репозиторий (frontend/backend/docs; для cross-repo — все): backend. Frontend и docs не изменялись.
- Base commit / ветка: предыдущий head PR `865403eb6c8b0a87f1f2f156f2a718385f190ba4`, ветка `task/bout-001.2-scraper-runtime-fix`. Исходный base `main`: `bdef8d51fa76678138d7f4ec403ab75006c6e45f`. URL PR и head SHA указываются после публикации; в этот файл они не записываются заранее.

## Результат
- Цель и выполненная работа: устранены два замечания независимого review (`NEEDS_CHANGES`) минимальными изменениями.
  1. HIGH: в режимах `NODE_ENV=test` и `BOUTSTATS_ISOLATE_DATABASE=1` подключение к PostgreSQL не инициируется, даже если `DATABASE_URL` уже задан в окружении процесса. Изоляция больше не ограничивается отказом загружать `.env.local`.
  2. MEDIUM: стандартный `POST /api/synthetic-runs` завершается только Native Fetch + Cheerio и не запускает Crawlee. Сравнение библиотек сохранено как отдельный явно вызываемый эксперимент в `compareLibraries()` / тестах ingestion. Поле `comparison` в стандартном сценарии равно `null`. Контракт frontend не менялся.
- Подтверждённая первопричина замечаний:
  1. `shouldIsolateDatabase()` запрещал только чтение `.env.local` / `.env`. `readDatabaseUrl()`, `PrismaService`, `Pool` и Prisma client продолжали использовать уже присутствующий `DATABASE_URL`.
  2. `SyntheticService.runScenario()` после основного прохода всё ещё ждал `compareLibrariesIsolated()`, то есть запускал Crawlee и мог задерживать завершение стандартного сценария.
- Изменённые файлы и причины:
  - `src/prisma/db.ts` — `readDatabaseUrl()` возвращает `undefined` в изолированном режиме; `createDatabaseClient()` отказывается создавать клиент.
  - `src/database/prisma.service.ts` — в изолированном режиме не создаются `Pool` и Prisma client.
  - `prisma.config.ts` — в изолированном режиме `connection` не получает `DATABASE_URL`.
  - `src/synthetic/synthetic.service.ts` — стандартный сценарий больше не импортирует и не вызывает сравнение/Crawlee; `comparison=null`.
  - `src/load-env.spec.ts`, `src/database/prisma.service.spec.ts`, `test/app.e2e-spec.ts`, `test/synthetic.e2e-spec.ts` — регрессии с вымышленным внешним `DATABASE_URL`.
  - `src/synthetic/synthetic.service.spec.ts` — стандартный сценарий не вызывает Crawlee.
  - `docs/reports/BOUT-001.2.md` — этот отчёт.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): frontend, Prisma schema/migrations, production PostgreSQL, Railway services, зависимости npm, реальный источник USA Wrestling, merge, deploy.

## Критерии приёмки
| Критерий | Статус (pass/fail/not-run) | Доказательство |
|---|---|---|
| `storedCount = 3` | pass | unit, e2e и изолированный production build: `storedCount=3` |
| `duplicates = 3` | pass | unit, e2e и изолированный production build: `duplicates=3` |
| `corrections = 1` | pass | unit, e2e и изолированный production build: `corrections=1` |
| `incomplete = 1` | pass | unit и e2e: `incomplete.length=1`; production build: `incomplete=1` |
| `ambiguous = 2` | pass | unit и e2e: `ambiguous.length=2`; production build: `ambiguous=2` |
| Ожидаемый `status = stopped` | pass | unit, e2e и production build: `status=stopped` |
| Намеренные HTTP 403 и сетевые ошибки сохраняются | pass | `errors` содержат `access-restricted` и `network` |
| Production PostgreSQL недоступна в изолированном режиме | pass | при вымышленном `DATABASE_URL=postgresql://synthetic:synthetic@203.0.113.10:5432/boutstats_isolated_fake` health: `configured=false`, `reachable=false`; `Pool` не создаётся |
| Стандартный сценарий не зависит от выполнения Crawlee | pass | `synthetic.service.spec.ts`: `crawlWithCrawleeCheerio` не вызывается; e2e/production: `comparison=null`; `dist/synthetic/synthetic.service.js` не импортирует Crawlee |
| Существующий frontend сохраняет совместимость | pass | контракт `POST/GET /api/synthetic-runs` сохранён; frontend не читает `comparison`; поле может быть `null` |
| PostgreSQL и её схема не изменены | pass | Prisma schema/migrations без diff; синтетика по-прежнему in-memory |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `npm test` | 5 files, 20 tests passed | Vitest; `NODE_ENV=test`, `BOUTSTATS_ISOLATE_DATABASE=1`; регрессии изоляции подставляют вымышленный внешний URL; без реальной сети источника |
| `npm run test:e2e` | 2 files, 5 tests passed | Nest testing module + локальный fixture server; health ожидает `configured: false` даже при вымышленном `DATABASE_URL` |
| `npm run typecheck` | успешно, exit 0 | `tsc --noEmit -p tsconfig.build.json` |
| `npm run lint` | успешно, exit 0 | `oxlint --type-aware src/ test/` |
| `npm run build` | успешно | `nest build`; команда сама к PostgreSQL не подключается |
| `node dist/main` + `GET /api/health` | `configured=false`, `reachable=false`, `DATABASE_URL is not set` | `NODE_ENV=production`, `BOUTSTATS_ISOLATE_DATABASE=1`, вымышленный URL `203.0.113.10`; порт 3012 |
| `POST /api/synthetic-runs` на production build | `status=stopped`, `library=cheerio-fetch`, `storedCount=3`, `duplicates=3`, `corrections=1`, `incomplete=1`, `ambiguous=2`, `comparison=null` | стандартный сценарий не ждал Crawlee |
| Проверка обычного Railway-режима с реальной БД | not-run | production PostgreSQL не использовалась; unit-тест подтверждает, что без флага изоляции `readDatabaseUrl()` возвращает заданный URL |
| Проверка на живом Railway | not-run | production deployment запрещён без разрешения владельца |

## Зависимости / интеграция (если применимо)
- Фактические версии изменённых зависимостей: зависимости не менялись. Runtime проверок: Node.js v24.19.0, npm 11.17.0. `@crawlee/cheerio` остаётся 4.0.2, `cheerio` 1.2.0.
- Версия и источник согласованного внешнего артефакта ядра: N/A. Mock/synthetic ответы не являются рассчитанными рейтингами.
- Ограничения проверок единственной production БД: схема production не читалась. Отдельной test БД нет. Синтетические записи в PostgreSQL не сохранялись. Изолированные проверки использовали только вымышленный URL documentation-сети `203.0.113.10` и не открывали соединение.

## Изоляция тестового окружения
Fail-closed правило: если `NODE_ENV=test` или `BOUTSTATS_ISOLATE_DATABASE=1`, приложение не использует `DATABASE_URL` процесса.
- `loadEnvFiles()` по-прежнему не читает `.env.local` / `.env`;
- `readDatabaseUrl()` возвращает `undefined`;
- `PrismaService` не создаёт `Pool` и Prisma client;
- `createDatabaseClient()` выбрасывает ошибку изоляции;
- `prisma.config.ts` не передаёт `connection`;
- регрессионные тесты задают вымышленный внешний URL и проверяют, что подключение не начинается.

Обычный режим Railway / локальный `start:dev` / `start:prod` без `NODE_ENV=test` и без `BOUTSTATS_ISOLATE_DATABASE=1` сохраняет прежнее поведение: читает `.env.local` при наличии и использует заданный `DATABASE_URL`.

## Состояние основного сценария без Crawlee
`POST /api/synthetic-runs` использует только `crawlWithCheerioFetch()` и in-memory store. Crawlee не импортируется сервисом сценария и не ожидается. `comparison` всегда `null`. Явный сравнительный эксперимент остаётся в `src/ingestion/library-compare.ts` и в тестах `test/ingestion.spec.ts`; он не входит в стандартный HTTP-сценарий и не влияет на запуск приложения.

## Риски и follow-up
- Непроверенные зоны и блокеры:
  - Живой Railway после исправления не проверялся: деплой не разрешён.
  - Обычный production-старт с настоящей `DATABASE_URL` в этом проходе не запускался, чтобы не обращаться к production PostgreSQL.
  - `prisma.config.ts` в изолированном режиме не проверялся отдельной командой Prisma CLI: `db:schema` читает схему и в этой задаче не требовался.
  - D-005/D-012 остаются OPEN. Реальный ingestion USA Wrestling по-прежнему BLOCKED.
- Решения, требующие согласования:
  - Нужен ли отдельный HTTP/CLI вход для явного запуска Crawlee-сравнения. Сейчас эксперимент доступен как функция и тесты, без нового endpoint.
  - Имеет ли смысл позже убрать `@crawlee/cheerio` из production-зависимостей. В этой задаче пакет не удалялся.
- Следующий шаг:
  1. Владелец передаёт PR в ChatGPT для повторного независимого review по новому head SHA.
  2. После review и отдельного разрешения на deploy проверить на Railway: `POST /api/synthetic-runs` → `status=stopped`, `storedCount=3`, `duplicates=3`, `corrections=1`, `comparison=null`.
  3. Реальный источник USA Wrestling не подключать до разрешений D-005/D-012.

## План проверки после согласованного деплоя
1. Не устанавливать `ps` только ради Crawlee.
2. На production frontend открыть Synthetic ingestion demo и выполнить `Run synthetic scenario`.
3. Ожидать `Stopped after access restriction`, library `cheerio-fetch`, stored unique bouts `3`, duplicates `3`, corrections `1`.
4. Убедиться, что incomplete/ambiguous/errors заполнены, сценарий не показывает `Failed` с нулевыми счётчиками, а завершение не зависит от Crawlee.
5. Не запускать реальный сбор с `usawmembership.com`.

## Передача
Ветка `task/bout-001.2-scraper-runtime-fix`. Issue: https://github.com/boutstats/boutstats_backend/issues/4. PR: https://github.com/boutstats/boutstats_backend/pull/5. URL PR и head SHA — в ответе после push. Merge не выполнялся. Секреты и персональные данные не включены.
