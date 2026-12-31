# boutstats.com — Backend

Серверная часть сервиса статистики и рейтингов юных борцов: разрешённые данные, API, хранение фактов и техническая интеграция внешнего рейтингового ядра.

**Статус:** Prisma ORM 8 подключён к контракту по `DATABASE.md` (PROPOSED). Приложение читает PostgreSQL через `DATABASE_URL`. Миграции на production в этой задаче не запускались. Синтетический ingestion по-прежнему использует in-memory store.

## Стек

NestJS · TypeScript · Prisma ORM 8 · PostgreSQL. Конкретные версии зафиксированы в `package.json` и `package-lock.json` по D-018.

## Связанные репозитории

- [Общепроектная документация](https://github.com/boutstats/boutstats_docs)
- [Frontend](https://github.com/boutstats/boutstats_frontend)
- [Backend](https://github.com/boutstats/boutstats_backend)

## Требования

- Node.js `>=24.15.0` (проверено на Node.js 24.19.0)
- npm 11
- PostgreSQL, доступный по `DATABASE_URL`

## Переменные среды

Скопируйте `.env.example` в `.env` или `.env.local`. Не коммитьте реальные значения.

- `DATABASE_URL` — строка подключения PostgreSQL. На Railway backend используйте внутренний URL сервиса Postgres. Локально используйте публичный URL Railway.
- `CORS_ORIGINS` — список origin frontend через запятую.
- `PORT` — порт HTTP. Railway задаёт его сам; локально по умолчанию `3001`.
- `BOUTSTATS_SYNTHETIC_CATALOG_API` — включает изолированный `GET /api/synthetic/tournaments` вне `NODE_ENV=test`. По умолчанию маршрут выключен и не связан с публичным каталогом.

## Команды

```bash
npm install
npm run start:dev
npm run build
npm run start:prod
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run contract:emit
npm run db:schema
```

`npm run db:schema` только читает схему и требует заданный `DATABASE_URL`. Команды `prisma db init`, `db update` и любые миграции не входят в текущий разрешённый объём.

API по умолчанию слушает [http://localhost:3001](http://localhost:3001).

## Endpoints

- `GET /api/health` — запуск API и состояние PostgreSQL
- `GET /api/database/status` — доступность БД и список таблиц `public`
- `GET /api/catalog` — спортсмены и схватки, если таблицы уже есть
- `GET /api/athletes` — список спортсменов
- `GET /api/matches` — список схваток
- `GET /api/synthetic-runs/latest` — последний синтетический прогон
- `POST /api/synthetic-runs` — ручной запуск синтетического сценария
- `GET /api/synthetic/tournaments` — изолированный синтетический каталог наблюдений; доступен в test-режиме или при `BOUTSTATS_SYNTHETIC_CATALOG_API=1`

Все демонстрационные записи синтетического сценария помечены как Synthetic Test Data. Запросы к `https://www.usawmembership.com/usaw_results` не выполняются. Синтетический каталог читает заранее загруженные in-memory наблюдения и не запускает скрейпинг на каждый HTTP-запрос.

Предварительный контракт внешнего рейтингового ядра находится в `src/rating-engine`. Mock-ответы содержат заранее заданные вымышленные значения и не являются рассчитанным рейтингом. Production-публикация рейтингов в текущем объёме не реализована.

## Процесс разработки

Станислав вручную формирует задачу в ChatGPT и передаёт её Cursor. После согласованного bootstrap работа ведётся в отдельной ветке; PR содержит ID задачи, ссылку на спецификацию и отчёт с проверками. Владелец передаёт PR в ChatGPT для review. Merge и релиз — только по отдельному решению. Автоматический оркестратор и auto-deploy не предусмотрены.

Реальное рейтинговое ядро делает отдельный разработчик. Демонстрационные данные — синтетические; mock не является реальным рейтингом. Не публиковать внутреннее ТЗ, PDF модели, секреты или реальные данные несовершеннолетних без разрешения.
