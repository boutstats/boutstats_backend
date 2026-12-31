# Отчёт BOUT-003.1 — USA Wrestling Data Adapter

## Задача
- ID: BOUT-003.1
- Статус: **BLOCKED** для реального пилота (D-005); реализация и локальные технические проверки выполнены, технический результат передаётся на независимый review. GitHub publication gate снят.
- Дата: 31.12.2026.
- Task: поручение владельца; [PROPOSED спецификация](https://github.com/boutstats/boutstats_docs/blob/32ac78788ad70c5f64a85b819beb41f41687fe8a/docs/tasks/BOUT-003.1.md), [docs PR #8](https://github.com/boutstats/boutstats_docs/pull/8), [backend Issue #10](https://github.com/boutstats/boutstats_backend/issues/10).
- Версия контекста: backend main `53226ad283b49edd3707b0042dba4c2e8d99507f`; docs main `2339a15e1da9f08c01247ffa2baf6aafe258e669`. Оба сравнения с main — identical. Дополнительный [BOUT-003](https://github.com/boutstats/boutstats_docs/blob/5181a9723bc466af416c1181122185bc41ce2ee1/docs/reports/BOUT-003.md), [PR #5](https://github.com/boutstats/boutstats_docs/pull/5) — открыт, не merged, head совпадает.
- Прочитаны AGENTS.md обоих repo, DATA_SOURCES, DATA_CONTRACT, DATABASE, DECISIONS, ARCHITECTURE, PROJECT_CONTEXT, GITHUB_WORKFLOW, README, REPORT_TEMPLATE, отчёты backend BOUT-001.1, BOUT-001.2, BOUT-002, BOUT-003.
- Локальные вложения DATA_SOURCES, DECISIONS, GITHUB_WORKFLOW, PROJECT_CONTEXT, PROJECT_INSTRUCTIONS, REPORT_TEMPLATE, ROADMAP и BOUT-000 отличаются от GitHub; ARCHITECTURE, DATABASE, QA, RATING_MODEL, REQUIREMENTS и BOUT-001 совпадают по git blob SHA. Использован GitHub по указанным владельцем ревизиям, а не более старые вложения. Вложения не изменялись.
- Целевые репозитории: [backend](https://github.com/boutstats/boutstats_backend), [docs](https://github.com/boutstats/boutstats_docs). Все три repo public, как зафиксировано D-014 в канонических AGENTS/DECISIONS.
- База: main в обоих repo, рабочая ветка `task/bout-003.1-usaw-data-adapter`. При первоначальном запуске GitHub connector позволил прочитать снимки, но запретил создание Issue и веток (403). После установки владельцем приложения для boutstats права записи восстановлены, обе main повторно сверены (identical), Issue и ветки созданы. Для локального git worktree исходные blob SHA и деревья проверены: backend `b8123ee245c75a9dfb0de98c579ae6a310d7268d`, docs `d67056e564af7e72397cc7a9be7ea9fe6469c37b`. Локальные baseline-коммиты воспроизводят эти деревья, а не историю remote; SHA локальных task-коммитов не являются GitHub head.

## Результат

Новый отдельный изолированный модуль `src/ingestion/usaw-catalog`.
Существующий synthetic ingestion/contract, NestJS routes, AppModule,
Prisma, пакетный manifest/lockfile и BOUT-004 не менялись.

| Файл | Назначение |
|---|---|
| src/ingestion/usaw-catalog/catalog.dto.ts | PROPOSED DTO, ограничения и структурированный результат |
| src/ingestion/usaw-catalog/catalog.adapter.ts | явный изолированный вызов Native Fetch, проверка доступа/URL, bounded read, Cheerio parse, календарь и диагностика |
| src/ingestion/usaw-catalog/catalog-index.ts | временный индекс наблюдений, дедупликация и конфликт кандидата |
| src/fixtures/usaw-catalog-pages.ts | придуманные синтетические HTML-страницы по колонкам/шаблонам ссылок BOUT-003 |
| src/ingestion/usaw-catalog/catalog.adapter.spec.ts | 38 синтетических unit tests, включая негативные сценарии |
| docs/reports/BOUT-003.1.md | настоящий отчёт |
| docs repo: docs/tasks/BOUT-003.1.md | PROPOSED спецификация |

### Поведение и ограничения

- Единственный разрешённый request URL фиксирован: `https://www.usawmembership.com/usaw_results`. В BOUT-003.1 hard cap 1 страница и максимум 25 **просматриваемых** строк; `maxRecords` можно снизить. Больший лимит отклоняется до I/O. Пагинация не реализована намеренно в пределах первого пилота; next-ссылки игнорируются.
- Только GET с redirect manual, credentials omit; без cookies, сканирования архива, proxy/маскировки и retry. Любой redirect блокирует run; Results/Placements никогда не запрашиваются.
- Timeout по умолчанию 10 секунд (можно указать 1..30000 ms); применяется к запросу и чтению тела. HTML ограничен 1 MiB. Тело и сырые строки не возвращаются и не логируются.
- 401/403/429/451 и HTML access markers / CAPTCHA / login wall → blocked; неожиданный content type, HTTP без признака ограничения, сетевой сбой, timeout, повреждённая структура → error, без записей. Проверки намеренно консервативны: возможна ложная остановка при совпадении marker.
- Подтверждённые заголовки Event/Date/Actions; единственная соответствующая таблица. Неполные строки, невалидные даты и ссылки, несовпадающие ID → invalid-row (номер строки, без сырого содержимого). Все невалидные → error.
- Date строго MM/DD/YYYY → YYYY-MM-DD с проверкой календаря, без timezone shift. Event ID строковый, включая ведущие нули; одинаков в обеих ссылках, не принятое stable identity.
- URL: только канонический absolute HTTPS или корневой relative path допустимого origin, без query, fragment, userinfo и подмены пути. Действия распознаются по наблюдаемым Results/Placements.
- Дедуп в пределах страницы по (dataKind, source, candidate ID), одинаковая мета повторно не увеличивает count; противоречащая мета исключает кандидата. Временный индекс повторных прогонов исключает дубли и конфликты без overwrite; состояние только in-memory, не durable import и не решение D-012. `retrievedAt` не участвует в идентичности.
- Синтетические записи имеют `dataKind=synthetic-test-data`. Live-режим существует как явный вызов с `sourceAccessConfirmed: true`, не запускается автоматически. Флаг — технический gate, а не подтверждение прав владельца источника; до решения не использовать.

### Изолированный результат: PROPOSED DTO

Фактический запуск собранного JavaScript с injected synthetic Fetch вернул
`status=ok`, `pagesRequested=1`, `rowsScanned=2`, `duplicates=0`,
`truncated=false`, 2 записей, `issues=[]`. Ни один реальный запрос
не выполнялся. Ниже первая вымышленная запись из вывода:

```json
{
  "dataKind": "synthetic-test-data",
  "source": "usaw-results",
  "tournamentExternalId": "900000001",
  "tournamentName": "Synthetic & Invitational",
  "eventDate": "2026-12-29",
  "resultsUrl": "https://www.usawmembership.com/usaw_results/900000001/results",
  "placementsUrl": "https://www.usawmembership.com/usaw_results/900000001/placements",
  "catalogUrl": "https://www.usawmembership.com/usaw_results",
  "retrievedAt": "2026-12-31T07:41:13.503Z"
}
```

Команда воспроизводимого запуска (после npm run build):

```bash
node --input-type=module <<'NODE'
import { fetchUsawCatalog } from './dist/ingestion/usaw-catalog/catalog.adapter.js';
import { SYNTHETIC_USAW_CATALOG } from './dist/fixtures/usaw-catalog-pages.js';
const result = await fetchUsawCatalog({
  mode: 'synthetic',
  fetchImpl: async () => new Response(SYNTHETIC_USAW_CATALOG, {
    headers: { 'content-type': 'text/html' },
  }),
});
console.log(JSON.stringify(result, null, 2));
if (result.status !== 'ok') process.exitCode = 1;
NODE
```

## Реальный пилот: BLOCKED

Ни одного GET к USA Wrestling в BOUT-003.1 не сделано. Отчёт BOUT-003
фиксирует отсутствие найденной лицензии/письменного согласия, публичный
HTML не равен подтверждённому разрешению на автоматизированный сбор,
D-005 OPEN, и условия владельца текущей задачи допускают запрос только
при подтверждённой допустимости. Отдельное разрешение на чтение
метаданных правообладателем либо иное явное основание не предоставлено.
Это не подтверждённая техническая блокировка HTTP, а незакрытый gate
допустимости. Без повторного исследования библиотеки и без юридического
заключения. При появлении основания и разрешении владельца можно
выполнить ровно один контрольный запрос в изолированном процессе;
не открывать action URL, не сохранять HTML. D-005/D-012 остаются OPEN.

## Prisma mapping (предложение; без реализации сохранения)

Актуальная схема `src/prisma/contract.prisma`.

| DTO | Возможное сопоставление | Ограничение |
|---|---|---|
| tournamentName | Tournament.name; normalizedName после принятой нормализации | не ключ идентичности |
| tournamentExternalId | ExternalTournamentIdentity.sourceKey | @@unique([source, sourceKey]); стабильность кандидата UNKNOWN |
| source | ExternalTournamentIdentity.source | PROPOSED usaw-results |
| eventDate | Tournament.startsOn (Date?) | дата каталога не доказывает диапазон; endsOn не заполнять |
| resultsUrl | Tournament.sourceUrl | поле может хранить только одну ссылку |
| placementsUrl, catalogUrl | нет отдельных колонок | сохранять в наблюдении отдельно после согласования схемы/контракта |
| retrievedAt | нет отдельной колонки | ImportRun.startedAt не эквивалентен времени наблюдения |
| dataKind | нет прямой колонки | synthetic запрещено записывать в production |
| disciplineId | Tournament.disciplineId (обязательный) | каталог не даёт дисциплину; нельзя создавать неизвестную/фиктивную Discipline |

Предложенный будущий алгоритм после D-005/D-012: в транзакции искать
identity (source, sourceKey); при конфликтующих наблюдениях — отдельная
проверка, не merge по названию. Новый Tournament + ExternalTournamentIdentity
создавать только при подтверждённой дисциплине и правиле идентичности, с
обработкой уникального ограничения. Для известных identity обновлять только
согласованные метаданные, сохраняя provenance наблюдений после решения о
контракте/схеме. Сейчас хранение заблокировано даже без вопроса доступа,
поскольку disciplineId обязателен. Не вводить таблицы, миграции, seed,
фиктивную дисциплину, SQL или production-соединения в этой задаче.

## Критерии приёмки

| Критерий | Статус | Доказательство |
|---|---|---|
| Отдельный адаптер | pass | код модуля + сборка |
| Event ID, DTO, даты, trusted URLs | pass (synthetic) | тесты и JSON |
| Повтор, no duplicates, conflict, ограничения, отсутствие полей | pass | 38 новых тестов |
| Реальные неперсональные metadata или конкретный blocker | pass (blocker) | pilot BLOCKED: отсутствует подтверждённое основание D-005 |
| Соответствие Prisma | pass (analysis) | таблица выше; обязательная дисциплина блокирует write |
| Архитектура не затронута | pass | только новые файлы в целевых repo |
| Production/математика/frontend/BOUT-004 | pass | не изменены и не вызывались |
| Issue, remote publication, PR | доступ восстановлен | Issue #10, обе task-ветки и docs PR #8 созданы; backend PR и итоговый head SHA фиксируются в Issue #10 при завершении публикации |
| Подтверждение live-формата и устойчивости ID | not-run | нет разрешённого live-запуска |

## Проверки

Снимок исходников загружен через GitHub connector, проверены blob SHA и
tree SHA. Node 24.24.0, npm 11.21.3. `npm ci --ignore-scripts --no-audit
--no-fund --fetch-retries=0 --fetch-timeout=10000` завершена (626 packages),
без изменения версий. Зафиксированы Cheerio 1.2.0, Vitest 5.1.2. Вывод
npm содержит предупреждение окружения unknown env config http-proxy и
deprecation существующих транзитивных пакетов при установке; зависимости
не обновлялись. Проверки выполнялись с `NODE_ENV=test`,
`BOUTSTATS_ISOLATE_DATABASE=1`, `DATABASE_URL=''`; не запускался сервер
production и не использовалась БД.

| Команда | Результат | Ограничения |
|---|---|---|
| npm test | exit 0, 8 files / 82 tests passed | synthetic, mocks |
| npm run test:e2e | exit 0, 3 files / 6 passed | существующие e2e, изолированная БД |
| npm run typecheck | exit 0 | tsconfig.build.json |
| npm run lint | exit 0, без замечаний к коду | oxlint; предупреждение npm среды |
| npm run build | exit 0 | Nest build |
| vitest run src/ingestion/usaw-catalog/catalog.adapter.spec.ts | exit 0, 38 passed | injected synthetic fetch; no source GET |
| изолированный вызов dist | exit 0, 2 вымышленных DTO | без real source / API |
| real GET / PostgreSQL / migration / deploy | not-run | заблокированы/вне scope |

## Риски и follow-up

- Структура реального HTML и неанглийские/нестандартные варианты ещё
  не проверены. Консервативный парсер может пропустить отличающуюся строку
  или остановить run при benign access marker. Устойчивость ID UNKNOWN.
- Для future >1 page требуется отдельно согласовать политику лимитов,
  задержки, пагинацию и права. Долговременная дедупликация и
  версионирование не входят в этот минимальный адаптер.
- Новых зависимостей и инфраструктуры нет. Нужна независимая техническая
  проверка после публикации.
- Не менялись общие решения/roadmap, поскольку приёмка владельцем не
  выполнена. D-005, D-012 остаются OPEN; D-017 соблюдён.
- Действия владельца: подтвердить допустимость чтения метаданных и передать
  опубликованные PR на независимый технический review. Не выполнять live
  pilot или merge до отдельного решения.

## Передача

Первоначально GitHub 403 был вызван отсутствием установки приложения
в организации boutstats. Владелец подключил приложение; connector видит
все три repo, issue/refs write и публикация docs подтверждены.
[Issue #10](https://github.com/boutstats/boutstats_backend/issues/10),
[docs PR #8](https://github.com/boutstats/boutstats_docs/pull/8),
docs head `32ac78788ad70c5f64a85b819beb41f41687fe8a`.
Backend переносится через GitHub Git Data API с родителем исходного remote main
(без локальной baseline-истории), только ранее проверенные новые файлы и
этот актуализированный отчёт. Backend PR, точный head SHA и результаты
проверки дерева фиксируются в Issue #10 после публикации. Предыдущие
локальные SHA не выдаются за remote. Merge/deploy не выполнялся.
