# Отчёт — подключение backend к Railway PostgreSQL

## Задача
- ID: отдельный BOUT-XXX владелец не назначал. Рабочая метка: railway-postgres.
- Статус: READY_FOR_REVIEW
- Дата: 24.12.2026
- Task MD / Issue (ссылка): отсутствует. Поручение владельца 24.12.2026: применить уже подготовленный Prisma-контракт к единственной production PostgreSQL на Railway. Это первая миграция пустой базы. Контракт `src/prisma/contract.prisma` согласован владельцем как стартовая схема; статус источника в `docs/DATABASE.md` остаётся PROPOSED. PR: https://github.com/boutstats/boutstats_backend/pull/2
- Версия контекста: `origin/main` документации `a2b2ce10f77850a54fb1aae52119ae7103c313b3`. Локальный `boutstats_docs` на момент работы: `f5c0b72e994e3a51063209d1b6f8d91099c4072a` (`task/bout-000`). Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DECISIONS.md, GITHUB_WORKFLOW.md, DATABASE.md, REPORT_TEMPLATE.md, `src/prisma/contract.prisma`, `prisma.config.ts`.
- Целевой репозиторий: backend.
- Base commit / ветка: `23bc35792005395c5e0373afd686741f82806bc4` (`task/railway-postgres`). Commit, push и новый PR в этом проходе не выполнялись.

## Результат
- Цель и выполненная работа: к пустой production PostgreSQL применена аддитивная инициализация контракта. Модели, поля и связи контракта не менялись. Данные не вставлялись. Reset, drop, truncate, delete, seed, `prisma db push` и команды с `--delete` не выполнялись.
- Изменённые файлы и причины:
  - `docs/reports/railway-postgres.md` — отчёт этого прохода.
  - `migrations/app/refs/db.json`, `migrations/snapshots/8e3debf8e0d76dc3e2cc38bf6e6d82bcd593444345cdde969344527c64a23b68/contract.json`, `migrations/snapshots/8e3debf8e0d76dc3e2cc38bf6e6d82bcd593444345cdde969344527c64a23b68/contract.d.ts` — служебный ref/snapshot, который `prisma db init` записал после успешного применения. Секретов в этих файлах нет.
- Вне scope: новая схема, рейтинговая математика, ingestion, seed, деплой Railway, merge, commit/push.

## Критерии приёмки
| Критерий | Статус | Доказательство |
|---|---|---|
| Работа в `task/railway-postgres`, чужие изменения не уничтожены | pass | `git status` до работы: clean, HEAD `23bc35792005395c5e0373afd686741f82806bc4` |
| До миграции `public` пустая | pass | `npx prisma db schema --json`: `tables: {}`, `serverVersionNumber: 180007`; `SHOW server_version` = `18.7`; `tableCount: 0` |
| Dry-run только создание структур | pass | 93 операции, все `operationClass: additive`; DDL: `CREATE TABLE`, unique/FK, `CREATE INDEX`; DROP/TRUNCATE/INSERT нет |
| Первая миграция применена | pass | `npx prisma db init --no-interactive`: Applied 93 operation(s), signed with contract `8e3debf8e0d76dc3e2cc38bf6e6d82bcd593444345cdde969344527c64a23b68` |
| Verify совпадает с контрактом | pass | `npx prisma db verify`: signature and schema match the contract |
| Health после миграции | pass | `GET /api/health` и `GET /api/database/status`: `reachable=true`, `schemaReady=true`, `tableCount=22` |
| Тесты без production `DATABASE_URL` в health/catalog e2e | pass | `test/app.e2e-spec.ts` по-прежнему снимает `DATABASE_URL`; `npm run test:e2e` 4 passed, health ожидает `configured: false` |
| Контракт не менялся | pass | `src/prisma/contract.prisma` без diff |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `git status` / `git rev-parse HEAD` | ветка `task/railway-postgres`, clean, HEAD `23bc35792005395c5e0373afd686741f82806bc4` | |
| `npx prisma db schema` | соединение успешно, схема `public` без прикладных таблиц | CLI печатает маскированный URL; в отчёт URL/хост не включены |
| `npx prisma db schema --json` | `ok: true`, `public.tables = {}`, `serverVersionNumber: 180007` | read-only |
| `SHOW server_version` + список `pg_tables` `public` | `18.7 (Debian 18.7-1.pgdg13+5)`, 0 таблиц | читались только версия, число и имена таблиц |
| `GET /api/health` до миграции | `configured=true`, `reachable=true`, `schemaReady=false`, `tableCount=0` | локальный backend уже был запущен |
| `npx prisma db init --dry-run` | 93 additive operations, dry run, изменений нет | полный список ниже |
| повторный список таблиц `public` перед apply | 0 таблиц | база всё ещё пустая |
| `npx prisma db init --no-interactive` | Applied 93 operations; signed; advanced ref `db` | `--no-interactive` добавлен, потому что сессия неинтерактивная; без `--delete` |
| `npx prisma db verify` | signature + schema match; `storageHash` `8e3debf8e0d76dc3e2cc38bf6e6d82bcd593444345cdde969344527c64a23b68`; `profileHash` `920532fde7341fbe4f5288c999ab3fa01252b7c83634ff4234ad3e8c751e2cc7` | mode: full (signature + schema, tolerant) |
| список таблиц `public` после apply | 22 таблицы, имена ниже | строки таблиц не читались |
| `GET /api/health` после apply | `reachable=true`, `schemaReady=true`, `tableCount=22` | backend не перезапускался: health читает `pg_tables` на каждый запрос |
| `GET /api/database/status` после apply | то же: `reachable=true`, `schemaReady=true`, `tableCount=22` | |
| `npm test` | 13 passed | unit/mock; `PrismaService` unit-тест снимает `DATABASE_URL` |
| `npm run test:e2e` | 4 passed | `test/app.e2e-spec.ts` снимает `DATABASE_URL` |
| `npm run lint` | успешно | |
| `npm run typecheck` | успешно | |

### Осмотр до миграции
- Сервер: PostgreSQL 18.7. Capabilities контракта `+postgres16` и `+postgresDriver` не повышались.
- `public`: 0 таблиц.

### Dry-run: полный список операций
`npx prisma db init --dry-run` запланировал 93 операции в одном contract space. Все операции additive.

Создание таблиц (22):
1. Create table `app_user`
2. Create table `athlete`
3. Create table `athlete_club`
4. Create table `club`
5. Create table `current_rating`
6. Create table `discipline`
7. Create table `division`
8. Create table `external_athlete_identity`
9. Create table `external_tournament_identity`
10. Create table `import_run`
11. Create table `match`
12. Create table `match_revision`
13. Create table `published_rating_snapshot`
14. Create table `published_rating_version`
15. Create table `rating_history`
16. Create table `rating_run`
17. Create table `review_item`
18. Create table `saved_athlete`
19. Create table `saved_club`
20. Create table `tournament`
21. Create table `tournament_series`
22. Create table `weight_class`

Unique constraints (13):
23. Add unique constraint on `app_user` (`email`)
24. Add unique constraint on `current_rating` (`runId`, `athleteId`, `pool`)
25. Add unique constraint on `discipline` (`code`)
26. Add unique constraint on `division` (`disciplineId`, `code`)
27. Add unique constraint on `external_athlete_identity` (`source`, `sourceKey`)
28. Add unique constraint on `external_tournament_identity` (`source`, `sourceKey`)
29. Add unique constraint on `match_revision` (`matchId`, `version`)
30. Add unique constraint on `published_rating_snapshot` (`publishedRunId`, `snapshotDate`, `athleteId`)
31. Add unique constraint on `published_rating_version` (`pool`)
32. Add unique constraint on `rating_history` (`runId`, `athleteId`, `pool`, `eventDate`)
33. Add unique constraint on `saved_athlete` (`userId`, `athleteId`)
34. Add unique constraint on `saved_club` (`userId`, `clubId`)
35. Add unique constraint on `weight_class` (`disciplineId`, `code`)

Indexes (30):
36. Create index `athlete_club_athleteId_clubId_idx_3fea7d89` on `athlete_club`
37. Create index `athlete_club_athleteId_idx_f1077160` on `athlete_club`
38. Create index `athlete_club_clubId_idx_7aff947d` on `athlete_club`
39. Create index `current_rating_athleteId_idx_f1077160` on `current_rating`
40. Create index `current_rating_runId_idx_a6016437` on `current_rating`
41. Create index `division_disciplineId_idx_e8c0205f` on `division`
42. Create index `external_athlete_identity_athleteId_idx_f1077160` on `external_athlete_identity`
43. Create index `external_tournament_identity_tournamentId_idx_d0bd97a6` on `external_tournament_identity`
44. Create index `match_athleteAId_idx_8e0f6aab` on `match`
45. Create index `match_athleteBId_idx_d7c1ae29` on `match`
46. Create index `match_disciplineId_idx_e8c0205f` on `match`
47. Create index `match_divisionId_idx_c61115f7` on `match`
48. Create index `match_tournamentId_idx_d0bd97a6` on `match`
49. Create index `match_weightClassId_idx_9dfc8822` on `match`
50. Create index `match_winnerAthleteId_idx_b881d42e` on `match`
51. Create index `match_revision_matchId_idx_4caf5ecc` on `match_revision`
52. Create index `published_rating_snapshot_athleteId_idx_f1077160` on `published_rating_snapshot`
53. Create index `published_rating_snapshot_publishedRunId_idx_9a0e7ac3` on `published_rating_snapshot`
54. Create index `published_rating_version_activeRunId_idx_46551b60` on `published_rating_version`
55. Create index `rating_history_athleteId_idx_f1077160` on `rating_history`
56. Create index `rating_history_runId_idx_a6016437` on `rating_history`
57. Create index `review_item_status_idx_e98638ab` on `review_item`
58. Create index `saved_athlete_athleteId_idx_f1077160` on `saved_athlete`
59. Create index `saved_athlete_userId_idx_a489d58a` on `saved_athlete`
60. Create index `saved_club_clubId_idx_7aff947d` on `saved_club`
61. Create index `saved_club_userId_idx_a489d58a` on `saved_club`
62. Create index `tournament_disciplineId_idx_e8c0205f` on `tournament`
63. Create index `tournament_seriesId_idx_582cd0a3` on `tournament`
64. Create index `tournament_series_disciplineId_idx_e8c0205f` on `tournament_series`
65. Create index `weight_class_disciplineId_idx_e8c0205f` on `weight_class`

Foreign keys (28):
66. Add foreign key `athlete_club_athleteId_fkey` on `athlete_club`
67. Add foreign key `athlete_club_clubId_fkey` on `athlete_club`
68. Add foreign key `current_rating_athleteId_fkey` on `current_rating`
69. Add foreign key `current_rating_runId_fkey` on `current_rating`
70. Add foreign key `division_disciplineId_fkey` on `division`
71. Add foreign key `external_athlete_identity_athleteId_fkey` on `external_athlete_identity`
72. Add foreign key `external_tournament_identity_tournamentId_fkey` on `external_tournament_identity`
73. Add foreign key `match_athleteAId_fkey` on `match`
74. Add foreign key `match_athleteBId_fkey` on `match`
75. Add foreign key `match_disciplineId_fkey` on `match`
76. Add foreign key `match_divisionId_fkey` on `match`
77. Add foreign key `match_tournamentId_fkey` on `match`
78. Add foreign key `match_weightClassId_fkey` on `match`
79. Add foreign key `match_winnerAthleteId_fkey` on `match`
80. Add foreign key `match_revision_matchId_fkey` on `match_revision`
81. Add foreign key `published_rating_snapshot_athleteId_fkey` on `published_rating_snapshot`
82. Add foreign key `published_rating_snapshot_publishedRunId_fkey` on `published_rating_snapshot`
83. Add foreign key `published_rating_version_activeRunId_fkey` on `published_rating_version`
84. Add foreign key `rating_history_athleteId_fkey` on `rating_history`
85. Add foreign key `rating_history_runId_fkey` on `rating_history`
86. Add foreign key `saved_athlete_athleteId_fkey` on `saved_athlete`
87. Add foreign key `saved_athlete_userId_fkey` on `saved_athlete`
88. Add foreign key `saved_club_clubId_fkey` on `saved_club`
89. Add foreign key `saved_club_userId_fkey` on `saved_club`
90. Add foreign key `tournament_disciplineId_fkey` on `tournament`
91. Add foreign key `tournament_seriesId_fkey` on `tournament`
92. Add foreign key `tournament_series_disciplineId_fkey` on `tournament_series`
93. Add foreign key `weight_class_disciplineId_fkey` on `weight_class`

Дополнительно dry-run сообщил: destination/hash `8e3debf8e0d76dc3e2cc38bf6e6d82bcd593444345cdde969344527c64a23b68`; would advance ref `db`. DDL preview содержал только `CREATE TABLE`, `ALTER TABLE ... ADD CONSTRAINT UNIQUE`, `CREATE INDEX`, `ALTER TABLE ... ADD CONSTRAINT FOREIGN KEY`. У `division` и `weight_class` в `CREATE TABLE` есть CHECK, что элементы `aliases` не NULL. Разрушающих операций не было.

### Применение
- Перед apply `public` оставалась пустой.
- `npx prisma db init --no-interactive` сначала обновил служебные записи Prisma, затем применил те же 93 операции и подписал базу контрактом `8e3debf8e0d76dc3e2cc38bf6e6d82bcd593444345cdde969344527c64a23b68`.
- Созданные таблицы `public` (22): `app_user`, `athlete`, `athlete_club`, `club`, `current_rating`, `discipline`, `division`, `external_athlete_identity`, `external_tournament_identity`, `import_run`, `match`, `match_revision`, `published_rating_snapshot`, `published_rating_version`, `rating_history`, `rating_run`, `review_item`, `saved_athlete`, `saved_club`, `tournament`, `tournament_series`, `weight_class`.
- Служебные записи Prisma в `public` отдельной прикладной таблицей не отобразились: `tableCount=22`.

## Зависимости / интеграция
- Новые пакеты не добавлялись. Prisma ORM 8.0.1, как в предыдущем проходе.
- Контракт: `src/prisma/contract.prisma` / emitted `src/prisma/contract.json`. Математическое ядро не вызывалось. Mock/synthetic ответы не являются рейтингами.
- Ограничения единственной production БД: отдельной test/staging базы нет. SQL integration на живой БД в unit/e2e не выполнялся. Проверялись только версия сервера, имена таблиц, verify контракта и health API. Содержимое строк не читалось. Backup/restore Railway в этом проходе не проверялись.

## Риски и follow-up
- `test/synthetic.e2e-spec.ts` не снимает `DATABASE_URL`. При наличии локального `.env.local` импорт `AppModule` загружает переменную через `src/prisma/db.ts` → `load-env`. Синтетический сценарий пишет в in-memory store, но `PrismaService` при заданном URL создаёт pool. Health/catalog e2e изоляцию сохраняют. Имеет смысл отдельно поручить synthetic e2e тоже снимать `DATABASE_URL`.
- README всё ещё говорит, что `prisma db init` не входит в разрешённый объём; этот проход выполнен по отдельному поручению владельца. README в этой задаче не менялся.
- `migrations/` пока untracked. Нужно отдельное решение владельца: включать ли snapshot/ref в git.
- Контракт DATABASE.md остаётся PROPOSED как источник; стартовая схема применена по согласованию владельца, без перевода DATABASE.md в ACCEPTED.
- Railway backend по-прежнему деплоит предыдущий `main`, пока нет отдельного разрешения на commit/push/redeploy.
- Следующий шаг: review PR https://github.com/boutstats/boutstats_backend/pull/2. Merge не выполнять без решения владельца.

## Передача
Ветка `task/railway-postgres`. Существующий PR: https://github.com/boutstats/boutstats_backend/pull/2. Head на момент постановки и текущего локального дерева без commit: `23bc35792005395c5e0373afd686741f82806bc4`. Commit, push и новый PR не выполнялись. Merge не выполнялся. Секреты не включены.
