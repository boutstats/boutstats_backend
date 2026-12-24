# Отчёт BOUT-001.1 — backend

## Задача
- ID: BOUT-001.1
- Статус: READY_FOR_REVIEW
- Дата: 23.12.2026
- Task MD / Issue (ссылка): отдельный task MD `BOUT-001.1` в docs на момент работы отсутствует. Использовано поручение владельца «BOUT-001.1 — Scraper Feasibility & Project Bootstrap» и связанная спецификация [BOUT-001](https://github.com/boutstats/boutstats_docs/blob/a2b2ce10f77850a54fb1aae52119ae7103c313b3/docs/tasks/BOUT-001.md). Issue не создавался.
- Версия контекста: commit SHA документации `a2b2ce10f77850a54fb1aae52119ae7103c313b3` (`origin/main` boutstats_docs). Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DATA_SOURCES.md, DECISIONS.md, ARCHITECTURE.md, BOUT-001.md, QA.md, REPORT_TEMPLATE.md.
- Целевой репозиторий (frontend/backend/docs; для cross-repo — все): backend, связанный frontend. Docs не изменялся.
- Base commit / ветка: `1eb56c41442b8ed4ac1723b0221e8f03bea70544`, `main`. Рабочая ветка: `task/bout-001.1`. Commit, push и PR не выполнялись.

## Результат
- Цель и выполненная работа: инициализирован локальный NestJS backend без БД; на одинаковых синтетических HTML-страницах сравнены Cheerio + Fetch и Crawlee CheerioCrawler; реализованы проверки пагинации, отсутствующих полей, повторного импорта, исправлений, сетевых ошибок и остановки при ограничении доступа; добавлен локальный API для ручного запуска синтетического сценария.
- Изменённые файлы и причины:
  - `package.json`, `package-lock.json` — bootstrap NestJS и зависимости сравнения библиотек.
  - `src/main.ts`, `src/app.*` — запуск API на порту 3001, health endpoint, CORS для `http://localhost:3000`.
  - `src/fixtures/*` — синтетические HTML-страницы и локальный fixture server на `127.0.0.1`.
  - `src/ingestion/*` — извлечение HTML, in-memory store, адаптеры Cheerio + Fetch и Crawlee, сравнение библиотек, политика остановки.
  - `src/synthetic/*` — ручной запуск сценария и DTO с меткой Synthetic Test Data.
  - `test/*`, `src/app.controller.spec.ts` — unit и e2e проверки.
  - `README.md` — фактические команды запуска.
  - `.gitignore`, конфиги Nest/TypeScript/Vitest/oxlint — каркас приложения.
  - `docs/reports/BOUT-001.1.md` — этот отчёт.
  - `AGENTS.md` не изменялся.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): Prisma schema, PostgreSQL, Railway, worker/очередь/cron, production-скрейпер, реальные запросы к источнику, математическая модель и рейтинги.

## Критерии приёмки
| Критерий | Статус (pass/fail/not-run) | Доказательство |
|---|---|---|
| Backend запускается локально | pass | `npm run start:dev`; `GET /api/health` → `{"status":"ok","service":"boutstats-backend"}` |
| Frontend получает синтетические данные от backend | pass | `POST /api/synthetic-runs` возвращает `dataKind=synthetic-test-data`; UI на `http://localhost:3000` отобразил статус, счётчики и таблицу |
| Cheerio + Fetch и Crawlee проверены на одинаковых fixtures | pass | `compareLibraries()` и тест `compares both libraries on the same synthetic pages`; оба обошли 2 страницы и извлекли одинаковые bout id |
| Тесты повторного импорта, пагинации и обработки ошибок пройдены | pass | `npm test`: 12 passed; `npm run test:e2e`: 3 passed |
| Подготовлено обоснование выбора библиотеки | pass | раздел «Сравнение библиотек» ниже |
| Версии зависимостей зафиксированы | pass | `package.json` и `package-lock.json` |
| Не выполнялись несогласованные операции с реальным источником и production | pass | fixture server слушает только `127.0.0.1`; запросов к `usawmembership.com`, БД, Railway и деплою не было |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `npm test` | 2 files, 12 tests passed | Vitest, без реальной сети источника |
| `npm run test:e2e` | 2 files, 3 tests passed | Nest testing module + локальный fixture server |
| `npm run typecheck` | успешно | `tsc --noEmit -p tsconfig.build.json` |
| `npm run lint` | успешно | oxlint |
| `npm run build` | успешно | `nest build` |
| `npm run start:dev` | Nest application successfully started, порт 3001 | локальный процесс, без production |
| `POST /api/synthetic-runs` | storedCount=3, duplicates=3, corrections=1, incomplete=1, ambiguous=2, status=stopped | только синтетика |

## Зависимости / интеграция (если применимо)
- Фактические версии:
  - Node.js 24.19.0, npm 11.17.0
  - `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/testing`: 12.7.6
  - `@nestjs/cli`, `@nestjs/schematics`: 12.1.0
  - `cheerio`: 1.2.0
  - `@crawlee/cheerio`: 4.0.2
  - `typescript`: 6.0.3
  - `vitest`: 5.1.2
  - `rxjs`: 7.8.2
- Почему не latest TypeScript 7.1.2: NestJS 12 CLI/schematics требуют TypeScript 6. Установлена ближайшая совместимая стабильная 6.0.3.
- Почему `@crawlee/cheerio`, а не полный пакет `crawlee`: для сравнения нужен CheerioCrawler; Playwright/Puppeteer не устанавливались.
- Почему Prisma не добавлен: задача запрещает БД; D-009/D-015 не разрешают создавать production PostgreSQL. Синтетический store — in-memory.
- `npm audit --omit=dev`: 16 vulnerabilities (1 moderate, 15 high) в транзитивных зависимостях Cheerio/`css-what`/`domutils`/`parse5`. Автоматический `npm audit fix` не запускался, чтобы не менять несвязанные версии без отдельного решения.
- Mock/synthetic ответы не являются рассчитанными рейтингами.
- Ограничения проверок единственной production БД: БД не создавалась и не проверялась.

## Сравнение библиотек
Одинаковые синтетические страницы: пагинация `/results` → `/results?page=2`, отсутствующий winner, неоднозначное имя `Taylor Kim`, повторный импорт, исправленный победитель, HTTP 403/429, обрыв соединения.

| Критерий | Cheerio + Fetch | Crawlee CheerioCrawler |
|---|---|---|
| Извлечение HTML | общий `extractResultsPage()` на Cheerio | тот же extractor после загрузки страницы |
| Пагинация | явный переход по `rel=next` | очередь `addRequests()` |
| Повторный импорт / исправления | общий in-memory store | тот же store; библиотека сама дедупликацию схваток не делает |
| Сетевые ошибки | исключение fetch фиксируется и обход останавливается | ошибка попадает в `failedRequestHandler` |
| Ограничение доступа | стоп на 401/403/429 без retry | потребовалась явная настройка: `maxRequestRetries: 0`, `ignoreHttpErrorStatusCodes`, `blockedStatusCodes: []`, `retryOnBlocked: false` |
| Побочные свойства | нет fingerprint/anti-bot обхода | CheerioCrawler по умолчанию использует impit и умеет `retryOnBlocked` для обхода bot protection; это отключено и для реального источника неприемлемо без отдельного разрешения |
| Зависимости | `cheerio` + встроенный `fetch` | дополнительный граф Crawlee 4 |

Playwright не запускался: синтетические fixtures — статический HTML, выполнения JavaScript нет. Нужен ли JS на реальном источнике, в этой задаче не проверялось, потому что автоматизированные запросы к источнику запрещены.

Рекомендация: для следующего синтетического/контролируемого пилота использовать **Cheerio + Fetch**. Извлечение на статическом HTML совпало с Crawlee, при этом проще гарантировать остановку при ограничении доступа и не подключать механизмы маскировки клиента. Crawlee имеет смысл пересмотреть позже, если появится разрешение на источник и подтвердится потребность в очереди, лимитах и устойчивом обходе большого числа страниц. Это рекомендация, не ACCEPTED-решение.

## Риски и follow-up
- Непроверенные зоны и блокеры: реальная структура `https://www.usawmembership.com/usaw_results` не исследовалась запросами. D-005 и D-012 остаются OPEN. Реальный ingestion BLOCKED до отдельного разрешения. Юридическая допустимость не оценивалась.
- Решения, требующие согласования: выбор Cheerio + Fetch; откладывание Prisma до разрешённой работы с БД; допустимость Crawlee/`impit` для будущего пилота.
- Следующий шаг: решение владельца о публикации ветки и PR; отдельно — разрешение или отказ на исследование реального источника. Не выполнять commit/push/PR без поручения.

## Передача
Ветка `task/bout-001.1`. Commit, push и PR не выполнялись. Merge не выполнялся. Секреты и персональные данные не включены.
