# boutstats.com — Backend

Серверная часть сервиса статистики и рейтингов юных борцов: разрешённые данные, API, хранение фактов и техническая интеграция внешнего рейтингового ядра.

**Статус:** локальный bootstrap BOUT-001.1. Есть NestJS API и синтетический ingestion на in-memory store. Prisma, PostgreSQL, Railway и реальный источник не подключены.

## Стек

NestJS · TypeScript. Утверждённый стек также включает Prisma ORM и PostgreSQL; в этой задаче БД не создавалась, хранение синтетических прогонов — in-memory. Конкретные версии зафиксированы в `package.json` и `package-lock.json` по D-018.

## Связанные репозитории

- [Общепроектная документация](https://github.com/boutstats/boutstats_docs)
- [Frontend](https://github.com/boutstats/boutstats_frontend)
- [Backend](https://github.com/boutstats/boutstats_backend)

## Требования

- Node.js `>=24.15.0` (проверено на Node.js 24.19.0)
- npm 11

Секреты и `DATABASE_URL` не требуются.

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
```

API по умолчанию слушает [http://localhost:3001](http://localhost:3001).

## Локальные endpoints

- `GET /api/health` — проверка запуска
- `GET /api/synthetic-runs/latest` — последний синтетический прогон
- `POST /api/synthetic-runs` — ручной запуск синтетического сценария

Все демонстрационные записи помечены как Synthetic Test Data. Запросы к `https://www.usawmembership.com/usaw_results` не выполняются.

## Процесс разработки

Станислав вручную формирует задачу в ChatGPT и передаёт её Cursor. После согласованного bootstrap работа ведётся в отдельной ветке; PR содержит ID задачи, ссылку на спецификацию и отчёт с проверками. Владелец передаёт PR в ChatGPT для review. Merge и релиз — только по отдельному решению. Автоматический оркестратор и auto-deploy не предусмотрены.

Реальное рейтинговое ядро делает отдельный разработчик. Демонстрационные данные — синтетические; mock не является реальным рейтингом. Не публиковать внутреннее ТЗ, PDF модели, секреты или реальные данные несовершеннолетних без разрешения.
