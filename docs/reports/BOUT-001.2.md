# Отчёт BOUT-001.2 — backend

## Задача
- ID: BOUT-001.2
- Статус: READY_FOR_REVIEW
- Дата: 30.12.2026
- Task MD / Issue (ссылка): отдельный task MD `BOUT-001.2` в `boutstats_docs` на момент работы отсутствует. Использовано поручение владельца «BOUT-001.2 — Scraper Runtime Fix». Issue: https://github.com/boutstats/boutstats_backend/issues/4. Связанные материалы: [BOUT-001](https://github.com/boutstats/boutstats_docs/blob/a2b2ce10f77850a54fb1aae52119ae7103c313b3/docs/tasks/BOUT-001.md), отчёт [BOUT-001.1](https://github.com/boutstats/boutstats_backend/blob/main/docs/reports/BOUT-001.1.md).
- Версия контекста: commit SHA документации `a2b2ce10f77850a54fb1aae52119ae7103c313b3` (`origin/main` boutstats_docs). Локальный clone docs на момент чтения был на `f5c0b72e994e3a51063209d1b6f8d91099c4072a` (`task/bout-000`); каноническая ревизия сверена с `origin/main`. Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DECISIONS.md, GITHUB_WORKFLOW.md, ARCHITECTURE.md, QA.md, DATA_SOURCES.md, REPORT_TEMPLATE.md, BOUT-001.md.
- Целевой репозиторий (frontend/backend/docs; для cross-repo — все): backend. Frontend и docs не изменялись.
- Base commit / ветка: `bdef8d51fa76678138d7f4ec403ab75006c6e45f`, `main`. Рабочая ветка: `task/bout-001.2-scraper-runtime-fix`. URL PR и head SHA указываются после публикации; в этот файл они не записываются заранее.

## Результат
- Цель и выполненная работа: устранён отказ основного синтетического сценария из-за сравнительного запуска Crawlee. Native Fetch + Cheerio выполняется первым и больше не зависит от успеха Crawlee. Сравнение библиотек оставлено изолированным экспериментом: его ошибка фиксируется в `errors`/`notes`, поле `comparison` становится `null`, статус основного сценария не переводится в `failed`. Системная утилита `ps` не устанавливалась. Prisma-контракт, схема PostgreSQL и frontend не менялись. Дополнительно усилена изоляция локальных тестов и проверки production build от `.env.local` / production `DATABASE_URL`.
- Подтверждённая первопричина:
  1. `SyntheticService.runScenario()` вызывал `compareLibraries()` **до** основного Cheerio + Fetch прохода.
  2. `compareLibraries()` безусловно ждал `crawlWithCrawleeCheerio()`. Исключение Crawlee попадало в общий `catch` сценария и возвращало `status=failed`, `processedCount=0`, `storedCount=0`. Поле `library` оставалось `cheerio-fetch` из начального snapshot, что совпадает с наблюдением на Railway.
  3. Установленный `@crawlee/core` 4.0.2 в `system-info/ps-tree.js` вызывает `spawn('ps', ['-A', '-o', 'ppid,pid,stat,rss,comm'])`. `memory-info.js` использует `psTree()` для снимка памяти; при ошибке пишется `Memory snapshot failed`.
  4. Сообщение Railway `spawn ps ENOENT` совпадает с этим путём. Локально на Windows Crawlee обычно вызывает `powershell`. Тот же отказ воспроизведён на production build: при блокировке spawn `ps`/`powershell` сценарий Cheerio + Fetch завершился с 3 уникальными схватками, а сравнение вернуло `Library comparison failed: spawn ps ENOENT`.
- Изменённые файлы и причины:
  - `src/synthetic/synthetic.service.ts` — основной сценарий Cheerio + Fetch выполняется до сравнения; ошибка сравнения не прерывает импорт.
  - `src/ingestion/library-compare.ts` — добавлен `compareLibrariesIsolated()`, который перехватывает отказ Crawlee.
  - `src/synthetic/synthetic.service.spec.ts` — проверка основного сценария при `spawn ps ENOENT`.
  - `test/ingestion.spec.ts` — проверка изоляции ошибки сравнения.
  - `test/synthetic.e2e-spec.ts` — сохранены критерии синтетики; статус `stopped` и ожидаемые 403/network ошибки проверяются явно; `comparison` допускается `null`; e2e не использует production `DATABASE_URL`.
  - `test/app.e2e-spec.ts`, `src/database/prisma.service.spec.ts`, `vitest.config.ts`, `vitest.config.e2e.ts` — тестовое окружение фиксирует пустой `DATABASE_URL` и флаг изоляции.
  - `src/load-env.ts`, `src/app.module.ts`, `prisma.config.ts`, `src/load-env.spec.ts` — при `NODE_ENV=test` или `BOUTSTATS_ISOLATE_DATABASE=1` локальные `.env` / `.env.local` не загружаются, в том числе если `DATABASE_URL` снят.
  - `docs/reports/BOUT-001.2.md` — этот отчёт.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): frontend, Prisma schema/migrations, production PostgreSQL, Railway services, установка `ps`/`procps`, реальный источник USA Wrestling, зависимости npm, merge, deploy.

## Критерии приёмки
| Критерий | Статус (pass/fail/not-run) | Доказательство |
|---|---|---|
| Извлекаются 3 уникальные схватки | pass | e2e и production build: `storedCount=3`, записи `SYN-BOUT-001..003` |
| Повторная обработка обнаруживает 3 дубля | pass | `duplicates=3` |
| Обнаруживается 1 исправление результата | pass | `corrections=1` |
| Неполные и неоднозначные записи обрабатываются корректно | pass | `incomplete=1`, `ambiguous=2` |
| Намеренные 403 и сетевые ошибки фиксируются, сценарий не маскируется под Completed | pass | `status=stopped`; errors содержат `access-restricted` и `network` |
| Ошибка Crawlee не блокирует Cheerio + Fetch | pass | unit-тест и production build при отказе сравнения: `storedCount=3`, `status=stopped`, `comparison=null` |
| `spawn ps ENOENT` больше не прерывает основной сценарий | pass | `synthetic.service.spec.ts` и локальный production build с блокировкой spawn процессного списка |
| Существующий frontend сохраняет совместимость | pass | контракт `POST/GET /api/synthetic-runs` сохранён; frontend не читает `comparison`; новые обязательные поля не добавлялись |
| PostgreSQL и её схема не изменены | pass | Prisma schema/migrations без diff; синтетика по-прежнему in-memory |
| Проверки изолированы от production PostgreSQL | pass | unit/e2e: `DATABASE_URL` не загружается из `.env.local`. Production start: isolation flag + dummy URL, health `reachable=false`, `ECONNREFUSED 127.0.0.1:1`. Записей в PostgreSQL не было. |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `npm test` | 5 files, 16 tests passed | Vitest; `NODE_ENV=test`, `DATABASE_URL=''`, `BOUTSTATS_ISOLATE_DATABASE=1`; без реальной сети источника |
| `npm run test:e2e` | 2 files, 4 tests passed | Nest testing module + локальный fixture server; health ожидает `configured: false` |
| `npm run typecheck` | успешно, exit 0 | `tsc --noEmit -p tsconfig.build.json` |
| `npm run lint` | успешно, exit 0 | `oxlint --type-aware src/ test/` |
| `npm run build` | успешно | `nest build`; команда сама к PostgreSQL не подключается |
| Диагностика `load-env` | при isolation и снятом `DATABASE_URL` hostKind=`none`; `.env.local` не injected | без открытия соединения с PostgreSQL |
| `node dist/main` + `GET /api/health` | `configured=true`, `reachable=false`, `connect ECONNREFUSED 127.0.0.1:1` | dummy URL на loopback; `.env.local` не загружался |
| `POST /api/synthetic-runs` на production build | `status=stopped`, `library=cheerio-fetch`, `storedCount=3`, `duplicates=3`, `corrections=1`, `incomplete=1`, `ambiguous=2` | порт 3011; Crawlee на этой машине доступен, сравнение успешно |
| production build при блокировке spawn `ps`/`powershell` | основной сценарий: 3 схватки, `comparison=null`, ошибка `Library comparison failed: spawn ps ENOENT` | локальная имитация; Railway после деплоя не проверялся |
| Проверка на живом Railway | not-run | production deployment запрещён без разрешения владельца |

## Зависимости / интеграция (если применимо)
- Фактические версии изменённых зависимостей: зависимости не менялись. Runtime проверок: Node.js v24.19.0, npm 11.17.0. `@crawlee/cheerio` остаётся 4.0.2, `cheerio` 1.2.0.
- Версия и источник согласованного внешнего артефакта ядра: N/A. Mock/synthetic ответы не являются рассчитанными рейтингами.
- Ограничения проверок единственной production БД: схема production не читалась. Отдельной test БД нет. Синтетические записи в PostgreSQL не сохранялись. Health production build обращался только к dummy `127.0.0.1:1`.

## Изоляция тестового окружения
Локальный `.env.local` содержит remote `DATABASE_URL`. Предыдущий проход уже показал: в PowerShell пустое присваивание снимает переменную, после чего `dotenv` и Nest `ConfigModule` загружают `.env.local`. Текущий механизм:
- `npm test` / `npm run test:e2e` выставляют `NODE_ENV=test`, пустой `DATABASE_URL` и `BOUTSTATS_ISOLATE_DATABASE=1`;
- `src/load-env.ts`, `ConfigModule.ignoreEnvFile` и `prisma.config.ts` в этом режиме не читают `.env.local`;
- unit-проверка `src/load-env.spec.ts` подтверждает, что `readDatabaseUrl()` остаётся пустым;
- локальная проверка production build запускалась с `BOUTSTATS_ISOLATE_DATABASE=1` и dummy URL `127.0.0.1:1`, поэтому даже снятый или пустой `DATABASE_URL` не мог подставить production.

Обычный локальный `start:dev` / `start:prod` без флага изоляции по-прежнему читает `.env.local`. Это рабочий режим разработчика, не тестовый прогон.

## Состояние основного сценария без Crawlee
Основной demo-run использует только `crawlWithCheerioFetch()` и in-memory store. Crawlee вызывается после импорта, повторного прохода, исправления, ambiguous/incomplete, HTTP 403 и network-drop. Если Crawlee недоступен:
- сохраняются 3 уникальные схватки;
- статус остаётся `stopped` из-за намеренного HTTP 403, а не `failed`;
- `comparison=null`;
- в `errors` добавляется сообщение сравнения, frontend показывает его в блоке Errors.

## Риски и follow-up
- Непроверенные зоны и блокеры:
  - Живой Railway после исправления не проверялся: деплой не разрешён.
  - На Windows исходный `spawn ps ENOENT` штатно не возникает, потому что Crawlee обычно вызывает PowerShell. Локальное доказательство — код `@crawlee/core` 4.0.2, совпадение сбоя production snapshot и имитация отказа spawn.
  - В предыдущем проходе первый локальный `node dist/main` прочитал `.env.local` после пустого `DATABASE_URL` в PowerShell и выполнил только read-only `GET /api/health`. Записей не было. В текущем проходе production build проверялся только в изолированном режиме.
  - D-005/D-012 остаются OPEN. Реальный ingestion USA Wrestling по-прежнему BLOCKED.
- Решения, требующие согласования:
  - Нужен ли Crawlee в runtime demo после того, как BOUT-001.1 рекомендовал Cheerio + Fetch. Сейчас сравнение сохранено как необязательный эксперимент.
  - Имеет ли смысл позже убрать `@crawlee/cheerio` из production-зависимостей. В этой задаче пакет не удалялся.
  - Установка `procps` на Railway не предлагается как исправление: задача требует убрать обязательную зависимость сценария от Crawlee.
- Следующий шаг:
  1. Владелец передаёт PR в ChatGPT для независимого review.
  2. После review и отдельного разрешения на deploy проверить на Railway: `POST /api/synthetic-runs` → `status=stopped`, `storedCount=3`, `duplicates=3`, `corrections=1`; ошибка Crawlee, если останется, не должна обнулять результат.
  3. Реальный источник USA Wrestling не подключать до разрешений D-005/D-012. Для следующего этапа сохранить Cheerio + Fetch, остановку на 401/403/429, карантин неоднозначных записей и запрет обхода anti-bot механизмов Crawlee/`impit`.

## План проверки после согласованного деплоя
1. Не устанавливать `ps` только ради Crawlee.
2. На production frontend открыть Synthetic ingestion demo и выполнить `Run synthetic scenario`.
3. Ожидать `Stopped after access restriction`, library `cheerio-fetch`, stored unique bouts `3`, duplicates `3`, corrections `1`.
4. Убедиться, что incomplete/ambiguous/errors заполнены, а сценарий не показывает `Failed` с нулевыми счётчиками.
5. Если Crawlee на Railway всё ещё не может вызвать `ps`, в `errors` допустимо сообщение сравнения; основной результат должен сохраниться.
6. Не запускать реальный сбор с `usawmembership.com`.

## Передача
Ветка `task/bout-001.2-scraper-runtime-fix`. Issue: https://github.com/boutstats/boutstats_backend/issues/4. URL PR и head SHA — в ответе после push. Merge не выполнялся. Секреты и персональные данные не включены.
