# Отчёт BOUT-003.1 — USA Wrestling Data Adapter

## Задача
- ID: BOUT-003.1
- Статус: **READY_FOR_REVIEW**. Реальный пилот остаётся **BLOCKED** (D-005/D-012 OPEN).
- Дата: 31.12.2026.
- Task: поручение владельца на QA review fix; [PROPOSED спецификация](https://github.com/boutstats/boutstats_docs/blob/task/bout-003.1-usaw-data-adapter/docs/tasks/BOUT-003.1.md), [docs PR #8](https://github.com/boutstats/boutstats_docs/pull/8), [backend PR #11](https://github.com/boutstats/boutstats_backend/pull/11), [backend Issue #10](https://github.com/boutstats/boutstats_backend/issues/10).
- Reviewed SHA до этого прохода: backend `f3169bf2d3f6de2b1956150bb813d63dcd0b9c76`; docs `32ac78788ad70c5f64a85b819beb41f41687fe8a`.
- Версия контекста: backend main `53226ad283b49edd3707b0042dba4c2e8d99507f`; docs main `2339a15e1da9f08c01247ffa2baf6aafe258e669`. Дополнительный [BOUT-003](https://github.com/boutstats/boutstats_docs/blob/5181a9723bc466af416c1181122185bc41ce2ee1/docs/reports/BOUT-003.md), [PR #5](https://github.com/boutstats/boutstats_docs/pull/5) — открыт, не merged.
- Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DECISIONS.md, GITHUB_WORKFLOW.md, QA.md, REPORT_TEMPLATE.md, DATA_SOURCES.md, ARCHITECTURE.md, task `docs/tasks/BOUT-003.1.md` и предыдущий отчёт.
- Целевые репозитории: [backend](https://github.com/boutstats/boutstats_backend), [docs](https://github.com/boutstats/boutstats_docs). Frontend не изменялся.
- База: main в обоих repo, рабочая ветка `task/bout-003.1-usaw-data-adapter`.

## Результат
- Цель и выполненная работа: точечно закрыто замечание QA. В `fetchUsawCatalog()` синтетический режим больше не принимает глобальный Native Fetch через `fetchImpl`. Mock Fetch в тестах сохранён. Live-режим без `sourceAccessConfirmed: true` по-прежнему отклоняется до I/O. Архитектура адаптера, зависимости, Prisma, frontend и математическое ядро не менялись.
- Исправление review:
  1. Синтетический режим отклоняет прямую передачу `fetch` / `globalThis.fetch` до выполнения запроса.
  2. Injected mock Fetch остаётся допустимым и используется существующими тестами.
  3. Добавлены регрессии: отказ глобального Native Fetch до I/O; mock Fetch работает; live без подтверждения отклоняется до I/O.
  4. Ограничения синтетического интерфейса и требования к mock-зависимостям записаны в task MD, JSDoc адаптера и этот отчёт.
- Изменённые файлы и причины:
  - `src/ingestion/usaw-catalog/catalog.adapter.ts` — guard синтетического режима против глобального Native Fetch; документация интерфейса.
  - `src/ingestion/usaw-catalog/catalog.adapter.spec.ts` — регрессии QA.
  - `docs/reports/BOUT-003.1.md` — этот отчёт.
  - docs repo: `docs/tasks/BOUT-003.1.md` — ограничения synthetic/`fetchImpl` и live gate.
- Вне scope (не изменено; математическое ядро — отдельный разработчик): архитектура адаптера, новые зависимости, Prisma schema/migrations, production PostgreSQL, frontend, BOUT-004, live GET к USA Wrestling, merge, deploy.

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

### Синтетический интерфейс и mock-зависимости

- `mode: 'synthetic'` требует injected `fetchImpl`. Это mock, который возвращает синтетический HTML/`Response`.
- Прямая передача глобального Native Fetch (`fetch`, `globalThis.fetch` или захваченная на загрузке модуля ссылка процесса) отклоняется исключением `Synthetic mode rejects global Native Fetch; inject a mock fetch` до I/O.
- Guard сравнивает идентичность функции. Он не распознаёт произвольную обёртку, которая внутри вызывает Native Fetch. Такая обёртка запрещена контрактом mock-зависимости: mock не должен делегировать глобальному Fetch, ходить в сеть или читать production-данные.
- `mode: 'live'` без `sourceAccessConfirmed === true` отклоняется исключением `Explicit synthetic fetch or confirmed live access required` до I/O.
- Тесты передают `vi.fn<typeof fetch>()` либо локальную mock-реализацию. Регрессия прямой передачи глобального Fetch использует `undici` MockAgent только как сетевой предохранитель теста; пакетный manifest не менялся.

### Изолированный результат: PROPOSED DTO

Фактический запуск собранного JavaScript с injected synthetic Fetch вернул
`status=ok`, `pagesRequested=1`, `rowsScanned=2`, 2 записи, `issues=[]`.
Тот же dist-запуск отклонил `fetchImpl: fetch` и `mode: 'live'` без
`sourceAccessConfirmed`. Ни один реальный запрос не выполнялся.
Первая вымышленная запись сохраняет прежнюю форму DTO:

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
  "retrievedAt": "ISO UTC datetime наблюдения"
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
заключения. D-005/D-012 остаются OPEN.

## Prisma mapping (предложение; без реализации сохранения)

Актуальная схема `src/prisma/contract.prisma`. Mapping не менялся в этом проходе.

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

Хранение заблокировано даже без вопроса доступа, поскольку disciplineId обязателен. Не вводить таблицы, миграции, seed, фиктивную дисциплину, SQL или production-соединения в этой задаче.

## Критерии приёмки

| Критерий | Статус | Доказательство |
|---|---|---|
| Отдельный адаптер | pass | код модуля + сборка |
| Event ID, DTO, даты, trusted URLs | pass (synthetic) | существующие тесты |
| Повтор, no duplicates, conflict, ограничения, отсутствие полей | pass | существующие синтетические тесты |
| Синтетический режим отклоняет глобальный Native Fetch до I/O | pass | регрессии `fetch` и `globalThis.fetch`; MockAgent `intercepted=0` |
| Mock Fetch остаётся допустимым | pass | существующие тесты и отдельная mock-реализация |
| Live без `sourceAccessConfirmed` отклоняется до I/O | pass | spy на `globalThis.fetch` не вызывался |
| Реальные неперсональные metadata или конкретный blocker | pass (blocker) | pilot BLOCKED: отсутствует подтверждённое основание D-005 |
| Соответствие Prisma | pass (analysis) | mapping без изменения схемы |
| Архитектура не затронута | pass | точечный guard и тесты; границы модуля сохранены |
| Production/математика/frontend/BOUT-004 | pass | не изменены и не вызывались |
| Issue, remote publication, PR | pass | существующие Issue #10, backend PR #11, docs PR #8 обновляются этим проходом |
| Подтверждение live-формата и устойчивости ID | not-run | нет разрешённого live-запуска |

## Проверки

Node.js v24.19.0, npm 11.17.0. Зависимости не устанавливались заново и не обновлялись. Проверки выполнялись с изоляцией тестов Vitest: `NODE_ENV=test`, `BOUTSTATS_ISOLATE_DATABASE=1`, `DATABASE_URL=''`. Production-сервер и БД не использовались. Вывод npm содержит предупреждение окружения unknown env config `devdir`.

| Команда | Результат | Ограничения |
|---|---|---|
| npm test | exit 0, 8 files / 87 tests passed | synthetic, mocks; +5 регрессий к предыдущим 82 |
| npm run test:e2e | exit 0, 3 files / 6 passed | существующие e2e, изолированная БД |
| npm run typecheck | exit 0 | tsconfig.build.json |
| npm run lint | exit 0, без замечаний к коду | oxlint --type-aware src/ test/ |
| npm run build | exit 0 | Nest build |
| vitest run src/ingestion/usaw-catalog/catalog.adapter.spec.ts | exit 0, 43 passed | injected synthetic fetch; no source GET |
| изолированный вызов dist | exit 0, 2 вымышленных DTO; native Fetch и live без флага отклонены | без real source / API |
| real GET / PostgreSQL / migration / deploy | not-run | заблокированы/вне scope |

## Зависимости / интеграция
- Фактические версии изменённых зависимостей: N/A, manifest и lockfile не менялись. Тест импортирует уже установленный транзитивный `undici` для MockAgent.
- Версия и источник согласованного внешнего артефакта ядра: N/A. Mock/synthetic ответы не являются рассчитанными рейтингами.
- Ограничения проверок единственной production БД: схема и данные production не читались и не изменялись.

## Риски и follow-up
- Guard ловит прямую передачу глобального Native Fetch. Обёртка, которая сама вызывает Native Fetch, технически может пройти identity-check; такая mock-зависимость запрещена и должна отклоняться review/тестами.
- Структура реального HTML и устойчивость ID не проверены: live-запуск не выполнялся.
- D-005, D-012 остаются OPEN; D-017 соблюдён.
- Следующий шаг: независимый review по новым SHA. Не выполнять live pilot или merge до отдельного решения владельца.

## Передача
Ветка `task/bout-003.1-usaw-data-adapter`. [Issue #10](https://github.com/boutstats/boutstats_backend/issues/10), [backend PR #11](https://github.com/boutstats/boutstats_backend/pull/11), [docs PR #8](https://github.com/boutstats/boutstats_docs/pull/8). Актуальные head SHA указываются после push. Merge/deploy не выполнялся. Секреты и персональные данные не включены.
