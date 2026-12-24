# Отчёт — подключение backend к Railway PostgreSQL

## Задача
- ID: отдельный BOUT-XXX владелец не назначал. Рабочая метка: railway-postgres.
- Статус: READY_FOR_REVIEW
- Дата: 24.12.2026
- Task MD / Issue (ссылка): отсутствует. Поручение владельца: настроить backend/frontend на чтение удалённой PostgreSQL и перечислить переменные среды. Владелец выбрал схему по PROPOSED `DATABASE.md`, сначала только осмотр без миграции, плейсхолдеры вместо URL.
- Версия контекста: локальный `boutstats_docs` `f5c0b72e994e3a51063209d1b6f8d91099c4072a` (`task/bout-000`); `origin/main` документации `a2b2ce10f77850a54fb1aae52119ae7103c313b3`. Прочитаны README, AGENTS.md, PROJECT_CONTEXT.md, DECISIONS.md, GITHUB_WORKFLOW.md, ARCHITECTURE.md, DATABASE.md, QA.md, REPORT_TEMPLATE.md.
- Целевой репозиторий: backend, связанный frontend. Docs не изменялся.
- Base commit / ветка: backend `950284a171762627d4d7e95d6b8a3b5947273642` (`origin/main`). Рабочая ветка: `task/railway-postgres`. Commit, push и PR не выполнялись.

## Результат
- Цель и выполненная работа: добавлен Prisma ORM 8, контракт по сущностям DATABASE.md, чтение PostgreSQL через `DATABASE_URL`, read-only осмотр таблиц `public`, API каталога. Миграции, seed и записи в production БД не выполнялись.
- Изменённые файлы и причины:
  - `package.json`, `package-lock.json` — Prisma ORM 8.0.1, `pg`, `@nestjs/config`.
  - `src/prisma/*`, `prisma.config.ts` — контракт и клиент.
  - `src/database/*`, `src/app.*`, `src/main.ts` — health/catalog API, CORS из `CORS_ORIGINS`, listen `0.0.0.0`.
  - `.env.example`, `README.md` — переменные без секретов.
  - `src/load-env.ts`, `prisma.config.ts`, `src/app.module.ts` — загрузка `.env.local` и `.env`.
  - тесты health/catalog на отсутствии `DATABASE_URL`.
- Вне scope: миграция схемы, запись данных, реальный ingestion, математическое ядро, деплой.

## Критерии приёмки
| Критерий | Статус | Доказательство |
|---|---|---|
| Backend читает `DATABASE_URL` и не требует секретов во frontend | pass | `src/prisma/db.ts`, `.env.example` |
| Контракт соответствует PROPOSED DATABASE.md | pass | `src/prisma/contract.prisma`, `npx prisma contract emit` успешен |
| Production-миграция не запускалась | pass | `db init` / migrate не выполнялись |
| Read API каталога | pass | `GET /api/health`, `/api/catalog`, `/api/athletes`, `/api/matches` |
| Тесты без production DATABASE_URL | pass | `npm test` 13 passed; `npm run test:e2e` 4 passed |
| Осмотр живой Railway БД | not-run | локально нет `DATABASE_URL` и файла `.env` |

## Проверки
| Команда | Результат | Ограничения |
|---|---|---|
| `npx prisma contract emit` | успешно | без подключения к БД |
| `npm run typecheck` | успешно | |
| `npm test` | 13 passed | mock/отсутствие DATABASE_URL |
| `npm run test:e2e` | 4 passed | DATABASE_URL снимается в e2e health/catalog |
| `npm run lint` | успешно | |
| `npm run build` | успешно | `dist/prisma/contract.json` скопирован |
| `GET /api/health` локально | `configured: false`, `DATABASE_URL is not set` | живая Railway БД не проверялась |
| `npm run db:schema` | not-run | нет DATABASE_URL |

## Зависимости / интеграция
- Node.js 24.19.0, npm 11.17.0
- Prisma ORM 8.0.1 (`prisma`, `@prisma/orm-postgres` и platform packages) — latest stable на 24.12.2026; PostgreSQL library GA. Prisma 7.10.1 остаётся поддерживаемой, но D-018 требует latest stable.
- `@nestjs/config` 12.1.2
- `pg` 8.23.1, `@types/pg` 8.23.1, `dotenv` 18.0.10, `temporal-polyfill` 1.0.9
- Почему Prisma 8, а не 7: `npm view prisma dist-tags` → `latest: 8.0.1`. Node 24.19.0 удовлетворяет engines Prisma 8 (`^24.11.0`).
- Mock/synthetic ответы не являются рейтингами. Rating tables только хранят переданные значения.
- Ограничения production БД: соединение с Railway не выполнялось; SQL integration на живой БД отсутствует.

## Риски и follow-up
- Нужен локальный `.env` с публичным `DATABASE_URL` для осмотра. Не присылать секрет в чат/Git.
- После осмотра отдельно согласовать SQL-план первой миграции, backup/rollback.
- Контракт использует `+postgres16`; фактическую версию Railway PostgreSQL нужно подтвердить осмотром.
- Auth остаётся OPEN: `app_user` хранит только id/email/displayName, без пароля и login API.
- Railway сейчас деплоит предыдущий `main`; новые endpoints появятся после commit/push/redeploy.
- Следующий шаг: после review владелец задаёт Railway-переменные и отдельно разрешает read-only осмотр схемы. Merge не выполнять без решения владельца.

## Передача
Ветка `task/railway-postgres`. URL PR и head SHA указываются после публикации. Merge не выполнялся. Секреты не включены.
