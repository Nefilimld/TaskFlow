# TaskFlow

**TaskFlow** — SaaS веб-приложение для управления проектами, задачами и командной работой с полным русскоязычным интерфейсом, светлой и тёмной темами, ролевой моделью доступа (RBAC), real-time синхронизацией и встроенной аналитикой выполнения.

> Готовый презентационный кейс, тексты откликов и сценарий 60-секундного демо-видео лежат в [docs/PORTFOLIO_CASE.md](docs/PORTFOLIO_CASE.md).

## Скриншоты интерфейса

### Лендинг Sunrise и живое превью
![Главная страница TaskFlow](docs/screenshots/01-landing.png)

### Kanban-доска (Светлая тема) и Палитра команд `Ctrl+K` (Тёмная тема Deep Navy)
| Kanban-доска (Светлая тема) | Палитра команд `Ctrl+K` (Deep Navy) |
| --- | --- |
| ![Kanban-доска в светлой теме](docs/screenshots/02-board-light.png) | ![Палитра команд Ctrl+K](docs/screenshots/03-board-dark-cmdk.png) |

### Карточка задачи с AI-декомпозицией и Календарь дедлайнов
| Детальная панель и «Разбить с AI» | Календарь дедлайнов |
| --- | --- |
| ![Детальная панель задачи и AI-подзадачи](docs/screenshots/04-task-ai-drawer.png) | ![Календарь дедлайнов](docs/screenshots/06-calendar-light.png) |

### Аналитика выполнения (5 графиков Recharts + KPI)
![Дашборд аналитики TaskFlow](docs/screenshots/05-analytics-dark.png)

## Основные возможности

- **Две темы оформления:** плавное переключение между светлой темой (Sunrise Light) и тёмной океанической темой (`Deep Navy`) с сохранением выбора в `localStorage`.
- **Палитра команд (`Ctrl+K` / `⌘K`) и горячие клавиши:** мгновенный поиск задач по названию, номеру или ключу (`TF-12`, `TF-`), быстрые действия (`C` — новая задача, `/` — поиск, `1–4` — переключение представлений, `?` — шпаргалка клавиш).
- **Мульти-пространства, настройки и RBAC:** поддержка нескольких рабочих пространств с четырьмя ролями (`ADMIN`, `MANAGER`, `MEMBER`, `VIEWER`), редактирование параметров и удаление пространств/проектов, управление тегами и редактирование профиля (`Имя` и `Должность`).
- **Kanban-доска:** кастомные колонки с цветами и WIP-лимитами, плавный Drag-and-Drop карточек и самих колонок (`@dnd-kit`), быстрое создание задач и Optimistic UI с откатом при ошибке.
- **Список / Таблица:** группировка по статусу, приоритету или исполнителю, сворачиваемые секции, сортировка по дедлайну, приоритету и заголовку, быстрое inline-редактирование.
- **Календарь дедлайнов:** переключение режимов «Месяц / Неделя» (русская локаль, неделя с понедельника), клик по дню для создания задачи, перенос дедлайнов перетаскиванием.
- **Детальная панель задачи:** мини-панель Markdown с предпросмотром, обложки, теги, исполнители, дедлайны, переупорядочиваемые чек-листы, комментарии с `@упоминаниями` и хронологическая история действий.
- **AI-декомпозиция подзадач («Разбить с AI»):** поддержка `GEMINI_API_KEY` (`gemini-2.5-flash`) и `OPENAI_API_KEY` (`gpt-4o-mini`) со строгой JSON-схемой ответа, а при отсутствии ключей — встроенный эвристический RU-генератор, работающий сразу «из коробки».
- **Real-time синхронизация и уведомления:** поток Server-Sent Events (`/api/realtime/projects/[projectId]` и `/api/realtime/notifications`) с индикатором соединения `Live`, колокольчиком уведомлений и проверкой горящих (< 24ч) и просроченных дедлайнов.
- **Статистика и аналитика (Recharts):** 4 KPI-карточки (включая переход из «Просрочено» к фильтру на доске) и 5 графиков за `7 / 14 / 30` дней: сгорание задач, статусы, приоритеты, загруженность по исполнителям и активность выполнения по дням.
- **Файлы и вложения:** загрузка файлов (`PNG`, `JPEG`, `WEBP`, `PDF`, `TXT`, `CSV`, `DOCX`, `XLSX`) с проверкой MIME-типов, magic bytes и лимита размера до чтения в память, установка обложки, внешние `http/https` ссылки.

## Технологический стек

- **Frontend / Backend:** Next.js 15 (App Router, `output: "standalone"`), React 19, TypeScript (`strict: true`), Tailwind CSS v4
- **UI и анимации:** Radix UI, Lucide Icons, Motion (`motion/react`), Recharts, `@dnd-kit/core`, `@dnd-kit/sortable`, Sonner
- **База данных и ORM:** PostgreSQL 16 + Prisma ORM (`@prisma/client`)
- **Авторизация и валидация:** Auth.js v5 (`next-auth`), `@auth/prisma-adapter`, `bcryptjs`, Zod, TanStack Query v5

## Пошаговый запуск локально (dev-режим)

### Предварительные требования

- Node.js `20+` и `npm`
- Docker Desktop (или локально установленный PostgreSQL 16)

### 1. Установка зависимостей

```bash
npm install
```

### 2. Настройка переменных окружения

Скопируйте `.env.example` в `.env`:

```bash
cp .env.example .env
```

В Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Обязательно укажите надёжный `AUTH_SECRET` (от 32 байт, например, сгенерированный через `npx auth secret` или `openssl rand -base64 32`). Значение `DATABASE_URL` в `.env.example` уже согласовано с `docker-compose.yml`.

### 3. Поднятие PostgreSQL 16

```bash
docker compose up -d
```

Дождитесь статуса `healthy` у контейнера базы данных (`docker compose ps`).

### 4. Применение схемы и заполнение seed-данными

Примените миграции Prisma:

```bash
npx prisma migrate dev
```

> При быстром локальном развёртывании без создания истории миграций можно синхронизировать схему напрямую: `npx prisma db push`.

Заполните базу реалистичными русскоязычными данными:

```bash
npx prisma db seed
```

### 5. Запуск в режиме разработки

```bash
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Деплой в продакшен (Docker / Railway / Render / VPS)

Для полноценной работы **real-time синхронизации (SSE)** и **локального хранилища загружаемых файлов** рекомендуется разворачивать TaskFlow на Docker-совместимой платформе (один долгоживущий Node-процесс + PostgreSQL 16 + persistent volume).

### Вариант 1: VPS / локальный продакшен через `docker-compose.prod.yml`

1. Подготовьте `.env` (укажите `AUTH_SECRET` и внешний `AUTH_URL`, например `https://taskflow.example.com`).
2. Соберите и запустите контейнеры приложения и PostgreSQL:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

3. Примените схему и демо-данные:

```bash
npx prisma db push
npx prisma db seed
```

### Вариант 2: Render (в 1 клик через `render.yaml`)

1. Подключите репозиторий к Render как **Blueprint** — платформа автоматически подхватит [render.yaml](render.yaml), создаст PostgreSQL (`taskflow-db`) и соберёт Web-сервис из [Dockerfile](Dockerfile).
2. Задайте `AUTH_URL` (публичный URL сервиса на Render) и при необходимости `GEMINI_API_KEY` / `OPENAI_API_KEY`.
3. После первого запуска выполните в Shell сервиса `npx prisma db push && npx prisma db seed`.

### Вариант 3: Railway (через `railway.toml`)

1. Создайте проект в Railway из GitHub-репозитория и добавьте сервис **PostgreSQL**.
2. Railway автоматически использует [railway.toml](railway.toml) и [Dockerfile](Dockerfile) с проверкой состояния `/api/health`.
3. Добавьте переменные `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `ENABLE_DEMO_LOGIN="true"`, `UPLOAD_DIR="/app/storage/uploads"`, подключите Volume на `/app/storage/uploads` и выполните `npx prisma db push && npx prisma db seed`.

### Проверка состояния (`GET /api/health`)

Эндпоинт `/api/health` проверяет доступность приложения и соединение с PostgreSQL (`SELECT 1`), возвращая `200 OK` (`{"status":"ok","database":"connected"}`) или `503 Service Unavailable` при недоступности БД.

## Демо-аккаунты (seed-данные)

После выполнения `npx prisma db seed` создаются 2 рабочих пространства (**FlowForge Studio** и **Личные проекты**), 4 проекта, 30 задач с историей за 14 дней и 5 пользователей.

На странице входа `/login` при `ENABLE_DEMO_LOGIN="true"` доступен блок **«Демо-вход в 1 клик»**, либо вход вручную по email и паролю **`TaskFlow2026!`**:

| Email | Имя | Роль | Должность |
| --- | --- | --- | --- |
| `admin@taskflow.ru` | Елена Соколова | `ADMIN` | Руководитель продукта |
| `manager@taskflow.ru` | Дмитрий Волков | `MANAGER` | Технический менеджер |
| `member@taskflow.ru` | Анна Морозова | `MEMBER` | Продуктовый дизайнер |
| `dev@taskflow.ru` | Максим Орлов | `MEMBER` | Full-stack разработчик |
| `viewer@taskflow.ru` | Ольга Кузнецова | `VIEWER` | Бизнес-аналитик |

## Переменные окружения (`.env`)

| Переменная | Обязательна | По умолчанию | Описание |
| --- | --- | --- | --- |
| `DATABASE_URL` | Да | — | Строка подключения к PostgreSQL (`postgresql://...`) |
| `AUTH_SECRET` | Да | — | Секретный ключ подписи сессий Auth.js v5 (от 32 байт) |
| `AUTH_URL` | Да | `http://localhost:3000` | Базовый URL приложения |
| `AUTH_GOOGLE_ID` | Нет | `""` | Client ID для Google OAuth (если пусто — кнопка скрыта) |
| `AUTH_GOOGLE_SECRET` | Нет | `""` | Client Secret для Google OAuth |
| `AUTH_GITHUB_ID` | Нет | `""` | Client ID для GitHub OAuth (если пусто — кнопка скрыта) |
| `AUTH_GITHUB_SECRET` | Нет | `""` | Client Secret для GitHub OAuth |
| `ENABLE_DEMO_LOGIN` | Нет | `"true"` | Включает кнопку «Демо-вход в 1 клик» на `/login` |
| `UPLOAD_DIR` | Нет | `"./storage/uploads"` | Директория хранения загруженных файлов (вне `public/`) |
| `MAX_UPLOAD_SIZE_MB` | Нет | `"10"` | Максимальный размер одного вложения в МБ (до `50`) |
| `GEMINI_API_KEY` | Нет | `""` | Ключ Google Gemini API для AI-декомпозиции подзадач |
| `OPENAI_API_KEY` | Нет | `""` | Ключ OpenAI API (используется, если не задан Gemini) |
| `CRON_SECRET` | Нет | `""` | Bearer-секрет для вызова `POST /api/notifications/check-deadlines` по расписанию |

## Основные npm-скрипты

| Команда | Назначение |
| --- | --- |
| `npm run dev` | Запуск dev-сервера Next.js (`--turbopack`) |
| `npm run build` | Production-сборка приложения (`standalone`) |
| `npm run start` | Запуск собранного production-сервера |
| `npm run lint` | Проверка кода ESLint (`eslint .`) |
| `npm run typecheck` | Проверка типов TypeScript (`tsc --noEmit`) |
| `npm run db:generate` | Генерация Prisma Client |
| `npm run db:validate` | Валидация `prisma/schema.prisma` |
| `npm run db:migrate` | Применение миграций Prisma (`prisma migrate dev`) |
| `npm run db:push` | Синхронизация схемы без миграций (`prisma db push`) |
| `npm run db:seed` | Заполнение БД демо-данными (`tsx prisma/seed.ts`) |
| `npm run db:studio` | Запуск Prisma Studio |

## Безопасность

- Все защищённые API-роуты проверяют авторизацию (`requireAuth`), членство в рабочем пространстве и разрешения RBAC (`401`/`403`/`404` без утечки чужих данных).
- Мутирующие эндпоинты проверяют заголовок источника запроса (`assertSameOrigin`), а регистрация и AI-генерация защищены rate limiter.
- Загружаемые файлы сохраняются в `UPLOAD_DIR` вне `public/`, проходят проверку белого списка MIME-типов, сигнатур (magic bytes) и размера до чтения в память, а раздаются строго через авторизованный `/api/attachments/[attachmentId]/download` с заголовком `X-Content-Type-Options: nosniff`.
