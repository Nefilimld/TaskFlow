# TaskFlow — Архитектурная и техническая спецификация (`SPEC.md`)

**Продукт:** TaskFlow — SaaS-платформа управления проектами, задачами и командной аналитикой.  
**Визуальный ориентир:** Единая двухповерхностная система «Sunrise x Deep Navy» по референсам Dribbble (*Sunrise Landing* + *Task Manager AI Dashboard*).  
**Язык продукта:** весь UI, ошибки валидации, уведомления, даты, графики и seed-данные строго на **русском языке**.

---

## 1. Технологический стек и ключевые решения

| Слой | Технология и версия | Обоснование выбора |
| :--- | :--- | :--- |
| **Фреймворк** | `Next.js 15.x` (App Router), `React 19`, `TypeScript` (`strict: true`) | Стабильная поддержка Server Components, Route Handlers, `next-auth@5` beta и `@dnd-kit`. Запрет на `any` и `TODO`-заглушки в ключевой логике. |
| **Стили и UI** | `Tailwind CSS v4` (`@theme inline`), `shadcn/ui`, `lucide-react`, `sonner` | Единый источник токенов [tokens.css](../design-system/taskflow/tokens.css), точные радиусы и контраст без сторонних тяжелых UI-фреймворков. |
| **Анимация** | `motion` (`motion/react`) + локальные шаблоны `Motion Primitives` | Совместимость с React 19 и `<MotionConfig reducedMotion="user">`. Прерываемая пружинная физика без `ease-in` и `scale(0)`. |
| **Drag-and-Drop** | `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | Сортировка колонок, перенос карточек между колонками и внутри них, доступное управление с клавиатуры, кастомный `DragOverlay`. |
| **Графики и даты** | `recharts`, `date-fns` (локаль `ru`) | Burndown, распределение по статусам/приоритетам и суточная активность с русской локалью и `tabular-nums`. |
| **Состояние и запросы** | `@tanstack/react-query` | Кэширование снапшотов проектов, дедупликация запросов, optimistic-мутации и синхронизация после SSE. |
| **База данных** | `PostgreSQL 16` (`docker-compose.yml`), `Prisma 6.x` (`prisma@^6`, `@prisma/client@^6`) | Зрелая совместимость Prisma 6 с `@auth/prisma-adapter`, транзакционным reorder и `tsx` для `prisma/seed.ts`. |
| **Аутентификация** | `Auth.js v5` (`next-auth@beta`, `@auth/prisma-adapter`), `bcryptjs` (cost `12`) | Поддержка `Credentials` (Email + пароль, 1-клик демо-вход) и условных OAuth-провайдеров Google и GitHub. |
| **Валидация** | `zod@^3.24` | Общие схемы валидации на клиенте и сервере с русскоязычными сообщениями об ошибках. |
| **Markdown в описаниях** | `react-markdown` (`skipHtml`, проверка протокола `http:` / `https:`) | Базовое форматирование (заголовки, списки, выделение, ссылки, код) без риска XSS через raw HTML или `javascript:`-ссылки. |

### Переменные окружения (`.env.example`)

```env
# База данных PostgreSQL (соответствует docker-compose.yml)
DATABASE_URL="postgresql://taskflow:taskflow_dev_password@localhost:5432/taskflow?schema=public"

# Auth.js v5
AUTH_SECRET="replace-with-32-byte-random-secret"
AUTH_URL="http://localhost:3000"

# Опциональные OAuth-провайдеры (при пустых значениях кнопки скрываются автоматически)
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""
AUTH_GITHUB_ID=""
AUTH_GITHUB_SECRET=""

# Демо-вход в 1 клик на странице /login
ENABLE_DEMO_LOGIN="true"

# Локальное хранилище вложений (вне public/)
UPLOAD_DIR="./storage/uploads"
MAX_UPLOAD_SIZE_MB="10"

# Опциональный AI-генератор подзадач (при пустых ключах работает встроенный RU-генератор)
GEMINI_API_KEY=""
OPENAI_API_KEY=""

# Секрет для внешнего cron-вызова проверки дедлайнов (опционально)
CRON_SECRET=""
```

---

## 2. Архитектура папок и маршрутизация

### Ключевое решение по URL
Рабочие маршруты строятся от явных параметров `/w/[workspaceSlug]/projects/[projectKey]/...`:
- Нет глобального рассинхрона «активного Workspace» между несколькими открытыми вкладками браузера.
- Работают прямые ссылки (deep links) на задачу `/w/[workspaceSlug]/projects/[projectKey]/board?task=TF-104`, уведомления и вкладку аналитики.
- Хлебные крошки (`Workspace / Проект`) и проверка доступа на сервере привязаны к конкретному `workspaceSlug` и `projectKey`.

### Дерево каталогов

```text
d:\porttfolio\
├── design-system/
│   └── taskflow/
│       ├── MASTER.md
│       └── tokens.css
├── docs/
│   └── SPEC.md
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── public/
│   └── covers/                       # Локальные обложки задач для seed (svg/png/webp не исполняемые; для обложек png/webp)
├── storage/
│   └── uploads/                      # Загрузки пользователей (в .gitignore, раздача только через API)
├── docker-compose.yml
├── .env.example
├── package.json
├── tsconfig.json                     # strict: true, алиас @/* -> ./src/*
└── src/
    ├── middleware.ts                 # Защита приватных маршрутов через Edge-совместимый authConfig
    ├── app/
    │   ├── layout.tsx                # Onest + JetBrains Mono, MotionConfig reducedMotion="user", Toaster
    │   ├── globals.css               # Tailwind v4 + импорт tokens.css + @theme inline
    │   ├── page.tsx                  # Публичный SaaS-лендинг Sunrise (/)
    │   ├── app/page.tsx              # Серверный редирект авторизованного пользователя в активный Workspace/Проект
    │   ├── (auth)/
    │   │   ├── login/page.tsx        # Вход (Email/пароль, OAuth если задан, Демо-вход в 1 клик)
    │   │   └── register/page.tsx     # Регистрация + автосоздание личного Workspace
    │   ├── (app)/
    │   │   ├── workspaces/[workspaceId]/team/page.tsx # Редирект на /w/[workspaceSlug]/team
    │   │   └── w/[workspaceSlug]/
    │   │       ├── layout.tsx        # AppShell: Sidebar (260px -> 72px), Mobile Drawer
    │   │       ├── page.tsx          # Редирект на первый активный проект Workspace
    │   │       ├── team/page.tsx     # Участники Workspace, приглашения, смена ролей, матрица RBAC
    │   │       ├── settings/page.tsx # Настройки Workspace и тегов
    │   │       └── projects/[projectKey]/
    │   │           ├── layout.tsx    # Двухполосный липкий стеклянный Header: поиск, крошки, виды, + Новая задача
    │   │           ├── board/page.tsx
    │   │           ├── list/page.tsx
    │   │           ├── calendar/page.tsx
    │   │           └── analytics/page.tsx
    │   └── api/
    │       ├── auth/
    │       │   ├── [...nextauth]/route.ts
    │       │   └── register/route.ts
    │       ├── me/route.ts
    │       ├── workspaces/
    │       │   ├── route.ts
    │       │   └── [workspaceId]/
    │       │       ├── route.ts
    │       │       ├── members/route.ts
    │       │       ├── members/[memberId]/route.ts
    │       │       ├── tags/route.ts
    │       │       ├── tags/[tagId]/route.ts
    │       │       └── projects/route.ts
    │       ├── projects/[projectId]/
    │       │   ├── route.ts
    │       │   ├── columns/route.ts
    │       │   ├── columns/reorder/route.ts
    │       │   ├── tasks/route.ts
    │       │   └── analytics/route.ts
    │       ├── columns/[columnId]/route.ts
    │       ├── tasks/[taskId]/
    │       │   ├── route.ts
    │       │   ├── move/route.ts
    │       │   ├── subtasks/route.ts
    │       │   ├── subtasks/reorder/route.ts
    │       │   ├── comments/route.ts
    │       │   └── attachments/route.ts
    │       ├── subtasks/[subtaskId]/route.ts
    │       ├── comments/[commentId]/route.ts
    │       ├── attachments/[attachmentId]/
    │       │   ├── route.ts
    │       │   ├── download/route.ts
    │       │   └── cover/route.ts
    │       ├── ai/subtasks/route.ts
    │       ├── notifications/
    │       │   ├── route.ts
    │       │   ├── read-all/route.ts
    │       │   ├── check-deadlines/route.ts
    │       │   └── [notificationId]/read/route.ts
    │       └── realtime/
    │           ├── projects/[projectId]/route.ts
    │           └── notifications/route.ts
    ├── components/
    │   ├── ui/                       # Базовые UI-примитивы (shadcn/ui под tokens.css)
    │   ├── motion/                   # Перенесённые шаблоны Motion Primitives
    │   └── layout/                   # AppShell, Sidebar, TopHeader, ProjectFilters, UserMenu, Skeletons
    ├── features/
    │   ├── auth/
    │   ├── workspaces/
    │   ├── projects/
    │   ├── board/
    │   ├── list/
    │   ├── calendar/
    │   ├── task-detail/
    │   ├── ai/
    │   ├── notifications/
    │   ├── analytics/
    │   └── team/
    ├── hooks/                        # useRealtimeProject, useRealtimeNotifications, useClickOutside
    ├── lib/
    │   ├── auth.config.ts            # Edge-совместимая конфигурация callbacks/pages
    │   ├── auth.ts                   # Node-конфигурация Auth.js (PrismaAdapter + Credentials + OAuth)
    │   ├── prisma.ts                 # Singleton PrismaClient
    │   ├── rbac.ts                   # Проверки доступа и матрицы ролей + IDOR-хелперы
    │   ├── errors.ts                 # Типизированные AppError и jsonError / jsonSuccess
    │   ├── csrf.ts                   # assertSameOrigin для мутирующих API
    │   ├── rate-limit.ts             # In-memory sliding window limiter
    │   ├── utils.ts                  # cn(), форматирование дат, генерация инициалов и ключей
    │   ├── realtime.ts             # Типизированная шина SSE-событий проекта и уведомлений на globalThis
    │   ├── realtime-types.ts       # Список и контракты событий проекта
    │   ├── realtime-client.ts      # Реестр X-Client-Mutation-Id для подавления собственного эха
    │   ├── storage/
    │   │   ├── adapter.ts            # Интерфейс StorageAdapter (готов к замене на S3)
    │   │   ├── local.ts              # LocalStorageAdapter
    │   │   └── validation.ts         # Проверка размера, MIME и magic bytes
    │   ├── notifications/
    │   │   ├── service.ts            # Создание уведомлений + @mention парсер
    │   │   └── deadlines.ts          # Троттлируемый дедлайн-синкер с dedupeKey
    │   ├── ai/
    │   │   └── subtask-generator.ts  # Gemini -> OpenAI -> RU-эвристика
    │   └── validations/              # Zod-схемы по доменам
    └── types/                        # Общие DTO и расширенные типы NextAuth Session
```

---

## 3. Модель данных (`prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============================================================================
// Перечисления
// ============================================================================

enum WorkspaceRole {
  ADMIN
  MANAGER
  MEMBER
  VIEWER
}

enum TaskPriority {
  CRITICAL
  HIGH
  MEDIUM
  LOW
}

enum AttachmentType {
  FILE
  LINK
}

enum ActivityAction {
  TASK_CREATED
  TASK_UPDATED
  TASK_MOVED
  TASK_DELETED
  TASK_COMPLETED
  TASK_REOPENED
  PRIORITY_CHANGED
  DUE_DATE_CHANGED
  ASSIGNEE_ADDED
  ASSIGNEE_REMOVED
  TAG_ADDED
  TAG_REMOVED
  SUBTASK_CREATED
  SUBTASK_TOGGLED
  SUBTASK_DELETED
  COMMENT_ADDED
  ATTACHMENT_ADDED
  ATTACHMENT_REMOVED
  COVER_UPDATED
}

enum NotificationType {
  TASK_ASSIGNED
  COMMENT_MENTION
  DEADLINE_SOON
  DEADLINE_OVERDUE
}

// ============================================================================
// Пользователи и Auth.js v5 (Prisma Adapter)
// ============================================================================

model User {
  id                 String   @id @default(cuid())
  name               String   @default("Пользователь")
  username           String   @unique @default(cuid())
  email              String   @unique
  emailVerified      DateTime?
  image              String?
  passwordHash       String?
  title              String?
  isDemo             Boolean  @default(false)
  defaultWorkspaceId String?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  accounts           Account[]
  sessions           Session[]
  memberships        WorkspaceMember[]
  createdProjects    Project[]          @relation("ProjectCreator")
  createdTasks       Task[]             @relation("TaskCreator")
  assignedTasks      TaskAssignee[]
  comments           Comment[]
  commentMentions    CommentMention[]
  uploadedAttachments Attachment[]
  activities         ActivityLog[]
  notifications      Notification[]     @relation("NotificationRecipient")
  triggeredNotifs    Notification[]     @relation("NotificationActor")
}

model Account {
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([provider, providerAccountId])
}

model Session {
  sessionToken String   @unique
  userId       String
  expires      DateTime

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model VerificationToken {
  identifier String
  token      String
  expires    DateTime

  @@id([identifier, token])
}

// ============================================================================
// Workspaces, участники и проекты
// ============================================================================

model Workspace {
  id          String   @id @default(cuid())
  name        String
  slug        String   @unique
  accentColor String   @default("#5B5CE6")
  logoText    String   @default("TF")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  members  WorkspaceMember[]
  projects Project[]
  tags     Tag[]
}

model WorkspaceMember {
  id          String        @id @default(cuid())
  workspaceId String
  userId      String
  role        WorkspaceRole @default(MEMBER)
  joinedAt    DateTime      @default(now())

  workspace Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([workspaceId, userId])
  @@index([userId])
}

model Project {
  id          String    @id @default(cuid())
  workspaceId String
  name        String
  key         String
  description String?   @db.Text
  color       String    @default("#5B5CE6")
  taskCounter Int       @default(0)
  startDate   DateTime?
  targetDate  DateTime?
  isArchived  Boolean   @default(false)
  createdById String
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  workspace Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  createdBy User      @relation("ProjectCreator", fields: [createdById], references: [id], onDelete: Restrict)
  columns   BoardColumn[]
  tasks     Task[]

  @@unique([workspaceId, key])
  @@index([workspaceId, isArchived])
}

model BoardColumn {
  id        String   @id @default(cuid())
  projectId String
  name      String
  color     String   @default("#667085")
  position  Int
  isDone    Boolean  @default(false)
  wipLimit  Int?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  tasks   Task[]

  @@index([projectId, position])
  @@map("columns")
}

// ============================================================================
// Задачи, подзадачи, теги, комментарии, вложения, активность
// ============================================================================

model Task {
  id                String       @id @default(cuid())
  projectId         String
  columnId          String
  number            Int
  title             String
  description       String?      @db.Text
  priority          TaskPriority @default(MEDIUM)
  position          Int
  dueDate           DateTime?
  completedAt       DateTime?
  coverUrl          String?
  coverAttachmentId String?      @unique
  creatorId         String
  createdAt         DateTime     @default(now())
  updatedAt         DateTime     @updatedAt

  project         Project        @relation(fields: [projectId], references: [id], onDelete: Cascade)
  column          BoardColumn    @relation(fields: [columnId], references: [id], onDelete: Cascade)
  creator         User           @relation("TaskCreator", fields: [creatorId], references: [id], onDelete: Restrict)
  coverAttachment Attachment?    @relation("TaskCoverAttachment", fields: [coverAttachmentId], references: [id], onDelete: SetNull)
  assignees       TaskAssignee[]
  tags            TaskTag[]
  subtasks        Subtask[]
  comments        Comment[]
  attachments     Attachment[]   @relation("TaskAttachments")
  activities      ActivityLog[]
  notifications   Notification[]

  @@unique([projectId, number])
  @@index([columnId, position])
  @@index([projectId, dueDate])
  @@index([projectId, completedAt])
  @@index([projectId, priority])
}

model TaskAssignee {
  taskId     String
  userId     String
  assignedAt DateTime @default(now())

  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([taskId, userId])
  @@index([userId])
}

model Tag {
  id          String   @id @default(cuid())
  workspaceId String
  name        String
  color       String   @default("#5B5CE6")
  createdAt   DateTime @default(now())

  workspace Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  tasks     TaskTag[]

  @@unique([workspaceId, name])
}

model TaskTag {
  taskId String
  tagId  String

  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
  tag  Tag  @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([taskId, tagId])
  @@index([tagId])
}

model Subtask {
  id          String   @id @default(cuid())
  taskId      String
  title       String
  isCompleted Boolean  @default(false)
  position    Int
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  task Task @relation(fields: [taskId], references: [id], onDelete: Cascade)

  @@index([taskId, position])
}

model Comment {
  id        String   @id @default(cuid())
  taskId    String
  authorId  String
  body      String   @db.Text
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  task     Task             @relation(fields: [taskId], references: [id], onDelete: Cascade)
  author   User             @relation(fields: [authorId], references: [id], onDelete: Cascade)
  mentions CommentMention[]

  @@index([taskId, createdAt])
}

model CommentMention {
  commentId String
  userId    String

  comment Comment @relation(fields: [commentId], references: [id], onDelete: Cascade)
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([commentId, userId])
  @@index([userId])
}

model Attachment {
  id           String         @id @default(cuid())
  taskId       String
  uploaderId   String
  type         AttachmentType @default(FILE)
  name         String
  url          String?
  storageKey   String?
  mimeType     String?
  sizeBytes    Int?
  domain       String?
  createdAt    DateTime       @default(now())

  task        Task  @relation("TaskAttachments", fields: [taskId], references: [id], onDelete: Cascade)
  uploader    User  @relation(fields: [uploaderId], references: [id], onDelete: Restrict)
  coverFor    Task? @relation("TaskCoverAttachment")

  @@index([taskId, createdAt])
}

model ActivityLog {
  id        String         @id @default(cuid())
  taskId    String
  actorId   String
  action    ActivityAction
  metadata  Json           @default("{}")
  createdAt DateTime       @default(now())

  task  Task @relation(fields: [taskId], references: [id], onDelete: Cascade)
  actor User @relation(fields: [actorId], references: [id], onDelete: Cascade)

  @@index([taskId, createdAt])
}

model Notification {
  id        String           @id @default(cuid())
  userId    String
  actorId   String?
  taskId    String?
  type      NotificationType
  title     String
  message   String
  linkUrl   String
  dedupeKey String?          @unique
  isRead    Boolean          @default(false)
  createdAt DateTime         @default(now())

  user  User  @relation("NotificationRecipient", fields: [userId], references: [id], onDelete: Cascade)
  actor User? @relation("NotificationActor", fields: [actorId], references: [id], onDelete: SetNull)
  task  Task? @relation(fields: [taskId], references: [id], onDelete: Cascade)

  @@index([userId, isRead, createdAt])
}
```

### Ключевые проектные решения по схеме

1. **Атомарная нумерация ключей задач (`TF-1`, `TF-2`):** при создании задачи инкремент `Project.taskCounter` и запись `Task.number` выполняются внутри одной `prisma.$transaction`, что исключает гонки при одновременном создании.
2. **Неуникальный индекс порядка (`position Int` + `@@index`):** `BoardColumn.position`, `Task.position` и `Subtask.position` намеренно не имеют `UNIQUE`-ограничения, чтобы переупорядочивание внутри `prisma.$transaction` выполнялось без временных нарушений уникальности.
3. **Семантика завершения через `BoardColumn.isDone`:** перенос задачи в колонку с `isDone = true` автоматически выставляет `completedAt = now()`, возврат в активную колонку сбрасывает `completedAt = null`. Это отвязывает Burndown и KPI от переименования колонок.
4. **Двойная связь `Task` и `Attachment`:** именованные отношения `"TaskAttachments"` (все вложения задачи) и `"TaskCoverAttachment"` (`coverAttachmentId @unique` со связью `onDelete: SetNull`). При удалении вложения, которое использовалось как обложка, API-обработчик дополнительно сбрасывает `coverUrl = null` в транзакции.
5. **Каскадное удаление колонок в БД и защита в API:** связь `Task.column` использует `onDelete: Cascade` (чтобы каскадное удаление проекта/воркспейса не падало в PostgreSQL), а запрет удаления последней или непустой колонки через пользовательский интерфейс контролируется на уровне бизнес-логики API.

---

## 4. Авторизация, сессии и безопасность

### Архитектура Auth.js v5
- **`src/lib/auth.config.ts`** (Edge-safe): содержит страницы (`/login`), условных OAuth-провайдеров и `callbacks.jwt` / `callbacks.session` / `callbacks.authorized`. Используется в `src/middleware.ts` без импорта Prisma или `bcryptjs`.
- **`src/lib/auth.ts`** (Node runtime): оборачивает `PrismaAdapter(prisma)` и добавляет:
  - `Credentials({ id: "credentials" })`: проверка email + пароль через `bcryptjs.compare` (cost `12`).
  - `Credentials({ id: "demo" })`: работает только при `ENABLE_DEMO_LOGIN !== "false"`, принимает `role` (`ADMIN | MANAGER | MEMBER | VIEWER`), находит seeded-пользователя (`isDemo: true`) для «FlowForge Studio» и выдаёт реальную подписанную `HttpOnly` JWT-сессию. Пароли в клиентский бандл не передаются.
  - `Google` и `GitHub`: регистрируются только если заполнены обе соответствующие env-переменные (`AUTH_GOOGLE_ID` + `AUTH_GOOGLE_SECRET`, `AUTH_GITHUB_ID` + `AUTH_GITHUB_SECRET`). Серверный хелпер `getEnabledOAuthProviders()` передаёт на `/login` доступные кнопки; при пустых ключах приложение запускается без ошибок.
- **Стратегия сессии:** `session: { strategy: "jwt" }` (обязательное требование Auth.js v5 для провайдера `Credentials`). В JWT хранятся `id`, `username`, `isDemo`; при OAuth-регистрации автоматически создаётся личный Workspace и уникальный `username`.

### Защита от IDOR, CSRF, утечки данных и XSS
1. **IDOR (полная проверка владения):** любой эндпоинт для `projectId`, `columnId`, `taskId`, `subtaskId`, `commentId`, `attachmentId` проверяет членство `session.user.id` в `WorkspaceMember` целевого Workspace, а также согласованность связей (`targetColumn.projectId === task.projectId`, все `assigneeIds` входят в `project.workspaceId`, все `tagIds` принадлежат `project.workspaceId`).
2. **Исключение утечек данных:** выборка пользователей в API всегда использует строгий `userPublicSelect` (`id`, `name`, `username`, `image`, `title`, `isDemo`); поля `passwordHash` и `email` (в публичных списках участников внутри задач) не отдаются лишним слоям.
3. **CSRF:** `SameSite=Lax` cookie Auth.js + вызов `assertSameOrigin(request)` во всех `POST`, `PATCH`, `PUT`, `DELETE` Route Handlers (сверка заголовков `Origin` / `Referer` с `Host` / `AUTH_URL`).
4. **Rate Limiting:** sliding-window limiter (`src/lib/rate-limit.ts`) на `POST /api/auth/register` (10 попыток / 15 мин с IP) и `POST /api/ai/subtasks` (20 запросов / мин на пользователя). В продакшене с несколькими репликами заменяется на Redis.
5. **Безопасное хранилище файлов (`StorageAdapter` -> `LocalStorageAdapter`):**
   - Сохранение вне `public/` по пути `./storage/uploads/<workspaceId>/<taskId>/<uuid>.<safeExt>` (защита от path traversal).
   - Разрешённые MIME-типы: `image/png`, `image/jpeg`, `image/webp`, `application/pdf`, `text/plain`, `text/csv`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`. **SVG запрещён** для исключения stored XSS.
   - Проверка **magic bytes** для изображений (`PNG`, `JPEG`, `WEBP`) и `PDF`, лимит размера `10 МБ` (`MAX_UPLOAD_SIZE_MB`).
   - Раздача только через защищённый `GET /api/attachments/[attachmentId]/download` с заголовками `X-Content-Type-Options: nosniff` и `Content-Disposition` по RFC 5987 (`attachment` по умолчанию, `inline` только для безопасных растровых изображений при `?inline=1`).
   - Поле `Task.coverUrl` принимает только локальные обложки вида `/covers/[a-z0-9-]+\.(png|webp|jpg)` или внутренний путь `/api/attachments/[id]/download?inline=1`. Внешние ссылки (`AttachmentType.LINK`) валидируются строго на протоколы `http:` и `https:`.

---

## 5. Матрица ролей и прав доступа (`WorkspaceRole`)

| Действие / Сущность | `ADMIN` | `MANAGER` | `MEMBER` | `VIEWER` |
| :--- | :---: | :---: | :---: | :---: |
| Просмотр Workspace, проектов, доски, списка, календаря, аналитики | Да | Да | Да | Да |
| Изменение настроек и удаление Workspace | Да | Нет | Нет | Нет |
| Приглашение, смена ролей и удаление участников (кроме последнего `ADMIN`) | Да | Нет | Нет | Нет |
| Создание, редактирование и архивирование проектов | Да | Да | Нет | Нет |
| Удаление проекта | Да | Нет | Нет | Нет |
| Управление колонками доски (создание, переименование, порядок, WIP, `isDone`) | Да | Да | Нет | Нет |
| Удаление колонки (если не последняя и без блокировки) | Да | Да | Нет | Нет |
| Создание тегов в Workspace | Да | Да | Да | Нет |
| Удаление тегов в Workspace | Да | Да | Нет | Нет |
| Создание, редактирование и перенос задач (DnD / статус / приоритет / дедлайн) | Да | Да | Да | Нет |
| Назначение и снятие исполнителей задачи | Да | Да | Только себя | Нет |
| Удаление задачи | Да | Нет | Нет | Нет |
| Управление подзадачами и AI-декомпозиция («Разбить с AI») | Да | Да | Да | Нет |
| Создание комментариев, `@упоминаний`, загрузка вложений и выбор обложки | Да | Да | Да | Нет |
| Редактирование и удаление чужих комментариев / вложений | Да | Да | Только свои | Нет |
| Просмотр и отметка прочтения собственных уведомлений | Да | Да | Да | Да |

**Правило для `VIEWER`:** на UI все кнопки создания/редактирования/удаления, инпуты комментариев, загрузки файлов и drag-and-drop отключены или скрыты с понятным бейджем «Режим просмотра». На бэкенде любой мутирующий запрос от `VIEWER` строго отклоняется с HTTP `403` и кодом `FORBIDDEN`.

---

## 6. Единые контракты и список API-эндпоинтов

### Формат ответа и ошибок
- **Успех:** `{ "data": T, "meta"?: Record<string, unknown> }`
- **Ошибка:** `{ "error": { "code": ErrorCode, "message": string, "details"?: Record<string, string[]> } }` (все сообщения строго на русском языке).
- **Коды ошибок (`ErrorCode`):**
  - `UNAUTHORIZED` (`401`) — сессия отсутствует или истекла.
  - `FORBIDDEN` (`403`) — недостаточно прав для действия или неверный Origin.
  - `NOT_FOUND` (`404`) — сущность не найдена или не принадлежит текущему Workspace.
  - `VALIDATION_ERROR` (`400` / `422`) — ошибки Zod-валидации с картой полей в `details`.
  - `CONFLICT` (`409`) — дубликат `slug`, `key`, `email`, попытка удалить последнего `ADMIN` или последнюю колонку.
  - `PAYLOAD_TOO_LARGE` (`413`) — файл превышает `MAX_UPLOAD_SIZE_MB`.
  - `UNSUPPORTED_MEDIA_TYPE` (`415`) — неподдерживаемый MIME или несоответствие magic bytes.
  - `RATE_LIMITED` (`429`) — превышен лимит запросов.
  - `INTERNAL_ERROR` (`500`) — внутренняя ошибка сервера без утечки stack trace.

### Карта эндпоинтов

| Домен | Метод и маршрут | Доступ | Назначение |
| :--- | :--- | :--- | :--- |
| **Auth / Профиль** | `GET, POST /api/auth/[...nextauth]` | Публичный | Обработчики Auth.js v5 (Credentials, Demo, OAuth). |
| | `POST /api/auth/register` | Публичный | Регистрация нового пользователя и создание личного Workspace. |
| | `GET, PATCH /api/me` | Авторизованный | Профиль пользователя, смена имени, должности и `defaultWorkspaceId`. |
| **Workspaces** | `GET, POST /api/workspaces` | Авторизованный | Список доступных Workspace и создание нового с базовым проектом. |
| | `GET, PATCH, DELETE /api/workspaces/[workspaceId]` | Все / `ADMIN` | Детали Workspace, обновление названия/цвета, удаление Workspace. |
| **Команда** | `GET, POST /api/workspaces/[workspaceId]/members` | Все / `ADMIN` | Список участников; добавление/приглашение пользователя по email. |
| | `PATCH, DELETE /api/workspaces/[workspaceId]/members/[memberId]` | `ADMIN` | Изменение роли (с защитой последнего `ADMIN`), исключение участника. |
| **Теги** | `GET, POST /api/workspaces/[workspaceId]/tags` | Все / `MEMBER+` | Список тегов Workspace и создание нового тега. |
| | `DELETE /api/workspaces/[workspaceId]/tags/[tagId]` | `MANAGER+` | Удаление тега из Workspace. |
| **Проекты** | `GET, POST /api/workspaces/[workspaceId]/projects` | Все / `MANAGER+` | Список проектов Workspace; создание проекта с 5 стартовыми колонками. |
| | `GET, PATCH, DELETE /api/projects/[projectId]` | Все / `MANAGER+` / `ADMIN` | Данные проекта + колонки + задачи (фильтры `q`, `assigneeId`, `priority`, `tagId`, `overdue`); архивация/обновление; удаление. |
| **Колонки** | `POST /api/projects/[projectId]/columns` | `MANAGER+` | Создание новой колонки доски. |
| | `PATCH /api/columns/reorder` | `MANAGER+` | Изменение порядка колонок (DnD). |
| | `PATCH, DELETE /api/columns/[columnId]` | `MANAGER+` | Редактирование названия/цвета/WIP/`isDone`; удаление (с переносом или проверкой пустоты). |
| **Задачи** | `POST /api/projects/[projectId]/tasks` | `MEMBER+` | Создание задачи с атомарной выдачей номера, записью `ActivityLog` и уведомлением исполнителей. |
| | `GET, PATCH, DELETE /api/tasks/[taskId]` | Все / `MEMBER+` / `ADMIN` | Карточка задачи (подзадачи, комментарии, вложения, история); обновление полей; удаление. |
| | `PATCH /api/tasks/reorder` | `MEMBER+` | Транзакционный перенос задачи между колонками / внутри колонки + обновление `completedAt`. |
| **Подзадачи и AI** | `POST /api/tasks/[taskId]/subtasks` | `MEMBER+` | Создание одной или пакета подзадач (`items: string[]`). |
| | `PATCH /api/tasks/[taskId]/subtasks/reorder` | `MEMBER+` | Переупорядочивание подзадач. |
| | `PATCH, DELETE /api/subtasks/[subtaskId]` | `MEMBER+` | Переключение `isCompleted`, правка текста, удаление. |
| | `POST /api/ai/subtasks` | `MEMBER+` | Генерация 4–7 подзадач по заголовку и описанию (Gemini / OpenAI / RU-эвристика). |
| **Комментарии** | `POST /api/tasks/[taskId]/comments` | `MEMBER+` | Публикация комментария, разбор `@username`, создание `CommentMention` и `Notification`. |
| | `PATCH, DELETE /api/comments/[commentId]` | Автор / `MANAGER+` | Правка или удаление комментария. |
| **Вложения** | `POST /api/tasks/[taskId]/attachments` | `MEMBER+` | Загрузка файла (`multipart/form-data`) или прикрепление ссылки (`LINK`). |
| | `GET /api/attachments/[attachmentId]/download` | Участник Workspace | Защищённая отдача файла из локального хранилища (`?inline=1` для превью изображений). |
| | `PATCH /api/attachments/[attachmentId]/cover` | `MEMBER+` | Установка или снятие вложения-изображения как обложки задачи. |
| | `DELETE /api/attachments/[attachmentId]` | Загрузивший / `MANAGER+` | Удаление вложения с диска и из БД (+ очистка `coverUrl` при необходимости). |
| **Аналитика** | `GET /api/projects/[projectId]/analytics` | Все участники | KPI и графики за `?range=14d\|30d\|all`: `burndown`, `byStatus`, `byPriority`, `dailyCompleted`. |
| **Уведомления** | `GET /api/notifications` | Авторизованный | Список уведомлений (`?filter=all\|unread`), ленивый вызов проверки дедлайнов. |
| | `PATCH /api/notifications/[notificationId]/read` | Получатель | Отметка одного уведомления прочитанным. |
| | `POST /api/notifications/read-all` | Авторизованный | Массовая отметка всех уведомлений пользователя прочитанными. |
| | `POST /api/notifications/check-deadlines` | Сессия / `CRON_SECRET` | Явная проверка приближающихся (24ч) и просроченных дедлайнов. |
| **Realtime SSE** | `GET /api/realtime/projects/[projectId]` | Участник Workspace | Поток событий проекта (`runtime = "nodejs"`, `dynamic = "force-dynamic"`). |
| | `GET /api/realtime/notifications` | Авторизованный | Персональный поток новых уведомлений пользователя. |

---

## 7. Real-time (SSE), дедлайн-уведомления и AI-декомпозиция

### Real-time синхронизация через SSE
- **Шина событий (`src/lib/realtime.ts`):** типизированный `EventEmitter`, прикреплённый к `globalThis.__taskflowRealtimeBus` (выдерживает HMR в Next.js dev). При горизонтальном масштабировании заменяется адаптером на Redis Pub/Sub без изменения API.
- **События канала проекта (`project:${projectId}`):**
  - `task.created`, `task.updated`, `task.moved`, `task.deleted`
  - `column.created`, `column.updated`, `column.reordered`, `column.deleted`
  - `subtask.changed`, `comment.changed`, `attachment.changed`, `tag.changed`
- **События канала уведомлений (`user:${userId}`):** `notification.created`, `notification.read`.
- **Подавление мерцаний при Optimistic UI:** клиент при мутации передаёт заголовок `X-Client-Mutation-Id` (`crypto.randomUUID()`). Сервер пробрасывает `mutationId` в payload SSE-события; вкладка-инициатор игнорирует собственное эхо, а остальные вкладки и пользователи применяют обновление мгновенно.
- **Надёжность соединения:** heartbeat-комментарий `: ping\n\n` каждые `25 сек`; при обрыве клиент переподключается с экспоненциальным backoff (`1s -> 2s -> 5s -> 15s -> 30s`) и подтягивает актуальный снапшот проекта.

### Механика уведомлений о дедлайнах
1. **Мгновенные уведомления:** создаются синхронно при назначении пользователя на задачу (`TASK_ASSIGNED`, кроме самоназначения) и при упоминании `@username` в комментарии (`COMMENT_MENTION`).
2. **Уведомления о сроках (`DEADLINE_SOON` за ≤ 24ч и `DEADLINE_OVERDUE` при просрочке):**
   - Выполняются идемпотентным сервисом `syncDeadlineNotificationsForUser(userId)` с защитой от дублей через `Notification.dedupeKey` (например, `overdue:${taskId}:${userId}:${YYYY-MM-DD}`).
   - Вызывается автоматически (не чаще 1 раза в 5 минут на пользователя) при загрузке AppShell / чтении `/api/notifications`, а также доступен через `POST /api/notifications/check-deadlines` для cron.

### AI-декомпозиция задач (`/api/ai/subtasks`)
1. При наличии `GEMINI_API_KEY` запрос отправляется в Gemini REST API (модель `gemini-2.5-flash`, `timeout: 8000ms`), с требованием строгого JSON-массива из 4–7 коротких действенных подзадач на русском языке и валидацией ответа через Zod.
2. Если ключ Gemini не задан или недоступен, проверяется `OPENAI_API_KEY` (`gpt-4o-mini`, `timeout: 8000ms`).
3. Если оба ключа отсутствуют (демо-режим) или внешний AI вернул ошибку, без сбоя запускается **контекстный русский эвристический генератор**: он извлекает маркированные пункты описания, распознаёт домен задачи (UI/дизайн, backend/API, база данных, авторизация, маркетинг/релиз, мобильная разработка, тестирование) и формирует релевантный чек-лист из 4–6 подзадач под формулировку конкретной задачи.
4. Клиент получает `{ suggestions: string[], source: "gemini" | "openai" | "heuristic" }` и позволяет пользователю снять/оставить галочки и добавить выбранные подзадачи одним кликом.

---

## 8. Дизайн-система и визуальные ориентиры («Sunrise x Deep Navy»)

Подробная спецификация зафиксирована в [MASTER.md](../design-system/taskflow/MASTER.md) и [tokens.css](../design-system/taskflow/tokens.css). Новая дизайн-система объединяет светлую витринную эстетику **Sunrise** и океаническую тёмную рабочую среду **Task Manager AI Dashboard**:

- **Лендинг `/` (`:root`, Sunrise Light):** белый фон `#FFFFFF`, вторичные блоки `#F4F7FC`, градиентные витринные секции `#6BB9FF → #2F78F2 → #154EC4` с точечной текстурой, глянцевые `rounded-full` pill-кнопки (`#55A6FF → #1F67E7`) и матовая стеклянная рамка вокруг встроенного тёмного превью TaskFlow.
- **Рабочее пространство (`[data-surface="workspace"]`, Deep Navy):**
  - Левый сворачиваемый сайдбар (`260px → 72px`): `#070D18`, активный проект отмечен левой вертикальной полосой `#38BDF8` и мягким градиентом;
  - Основной canvas: `#0A1424` с верхней радиальной подсветкой;
  - Двухполосный полупрозрачный липкий хедер (`rgba(11, 25, 45, 0.88)` + `blur(14px)`): underline-поиск и системные контролы сверху, хлебные крошки, сегментный переключатель представлений и акцентная кнопка `#5FA6F9` (с тёмным текстом `#071221`) снизу;
  - Колонки доски `#0E1C31` (цветная левая полоса в заголовке) и карточки `#12233B` (`1px solid #1A2D47`, верхний внутренний блик, пастельные полупрозрачные пилюли приоритетов `CRITICAL / HIGH / MEDIUM / LOW`).
- **Мост авторизации (`/login`, `/register`):** асимметричный split — левая колонка в градиенте Sunrise, правая форма и блок «Демо-вход в 1 клик» в Deep Navy `#091322`.
- **Типографика и физика:** `Onest` + `JetBrains Mono`, `tabular-nums` для всех числовых показателей и дат; `DragOverlay` с наклоном `rotate-[1.5deg] scale-[1.02]` и полупрозрачным placeholder; Optimistic UI с мгновенным откатом через `sonner`.
- **Порталы Radix UI:** все выпадающие меню, диалоги, селекты и тултипы явно несут `data-surface="workspace"` (или `"landing"` при необходимости), чтобы не терять тему внутри `document.body`.

---

## 9. Спецификация seed-данных (`prisma/seed.ts`)

### Пользователи (5 человек с реалистичными профилями)

| Имя | Email | Username | Должность | Роль в «FlowForge Studio» |
| :--- | :--- | :--- | :--- | :--- |
| Елена Соколова | `admin@taskflow.ru` | `@elena` | Руководитель продукта | `ADMIN` |
| Дмитрий Волков | `manager@taskflow.ru` | `@dmitry` | Технический менеджер | `MANAGER` |
| Анна Морозова | `member@taskflow.ru` | `@anna` | Продуктовый дизайнер | `MEMBER` |
| Максим Орлов | `dev@taskflow.ru` | `@maxim` | Full-stack разработчик | `MEMBER` |
| Ольга Кузнецова | `viewer@taskflow.ru` | `@olga` | Бизнес-аналитик | `VIEWER` |

Для локальной проверки входа по email/паролю всем демо-аккаунтам задаётся общий bcrypt-хеш тестового пароля (документируется только в `seed.ts` и подсказке на форме `/login`, без утечки в API).

### Workspaces и проекты (2 Workspace, 4 проекта, 30 задач)
1. **Workspace 1: «FlowForge Studio» (`flowforge-studio`)**
   - **«Запуск SaaS TaskFlow» (`TF`)** — 12 задач, охватывающих архитектуру, авторизацию, Kanban DnD, AI-декомпозицию, аналитику и нагрузочное тестирование.
   - **«Редизайн мобильного приложения» (`MOB`)** — 8 задач (навигация, адаптивные фильтры, жесты свайпа, тёмная/светлая контрастность карточек, обложки).
   - **«Маркетинг и релиз Q4» (`MKT`)** — 7 задач (лендинг релиза, документация онбординга, вебинар для B2B-команд, кейсы).
2. **Workspace 2: «Личные проекты» (`personal-projects`)**
   - **«Идеи и заметки» (`PER`)** — 3 задачи (участие Елены Соколовой как `ADMIN`, для проверки мгновенного переключения Workspace).

### Обогащение seed-данных
- В каждом проекте 5 стандартных колонок: `Бэклог`, `К выполнению`, `В работе`, `На ревью`, `Готово` (`isDone: true`).
- Задачи равномерно распределены по колонкам и приоритетам (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), имеют подзадачи (часть закрыта), теги (`Фронтенд`, `Бэкенд`, `Дизайн`, `Релиз`, `Баг`, `Аналитика`, `UX`), 4 локальные обложки в `public/covers/`, комментарии с `@упоминаниями` (`@anna`, `@maxim`, `@dmitry`), внешние ссылки на макеты/спецификации, записи `ActivityLog` и уведомления всех 4 типов.
- Дедлайны включают просроченные даты, задачи на «сегодня»/ближайшие 24 часа и плановые даты в текущем месяце; у завершённых задач `completedAt` распределены по последним 14 дням для живых графиков Burndown и активности.

---

## 10. Поэтапный план реализации

1. **Фаза 1 — Фундамент, дизайн-токены, PostgreSQL и Seed:**
   - Инициализация Next.js 15 (`strict: true`, Tailwind v4), подключение `tokens.css` и шрифтов `Onest` / `JetBrains Mono`.
   - Создание `docker-compose.yml` (PostgreSQL 16), `.env.example`, `prisma/schema.prisma`, первой миграции и `prisma/seed.ts` (30 задач + локальные обложки в `public/covers/`).
   - Проверка `npx tsc --noEmit`.
2. **Фаза 2 — Авторизация, RBAC и управление Workspace:**
   - Настройка Auth.js v5 (`auth.config.ts` + `auth.ts`), Email/пароль, условные Google/GitHub и 1-клик демо-вход по 4 ролям.
   - Реализация `rbac.ts`, `errors.ts`, `csrf.ts`, `rate-limit.ts`, `middleware.ts`.
   - API для `/api/me`, Workspaces, участников (команды), тегов и проектов.
   - Страницы `/login` и `/register` в асимметричной компоновке. Проверка `npx tsc --noEmit`.
3. **Фаза 3 — Полный Backend API, AI, аналитика, файлы и SSE:**
   - API колонок (включая reorder), задач (CRUD + транзакционный `/move` с `isDone` / `completedAt`), подзадач (вкл. пакетное создание и reorder), комментариев с `@упоминаниями`.
   - `LocalStorageAdapter` с проверкой MIME/magic bytes, загрузкой, раздачей и назначением обложки.
   - Сервис `/api/ai/subtasks`, агрегатор `/api/projects/[projectId]/analytics`, уведомления + дедлайн-синкер, SSE-шина и route handlers `/api/realtime/**`.
   - Проверка `npx tsc --noEmit`.
4. **Фаза 4 — App Shell и основные представления (Kanban, Список, Календарь):**
   - *(Перед началом этой фазы — обязательный стоп-опрос по UI-звукам Openverse и микро-виджетам DesignBookmark Motion + установка локальных шаблонов `Motion Primitives`.)*
   - Реализация сворачиваемого сайдбара (`264px -> 72px` + мобильный Drawer), липкого стеклянного хедера, хлебных крошек, быстрых фильтров и стека аватаров.
   - Kanban-доска на `@dnd-kit` (карточки + колонки, `DragOverlay`, быстрое добавление задачи в колонку, Optimistic UI + `sonner`), Список/Таблица с группировкой и inline-редактированием, Календарь дедлайнов (месяц/неделя + клик по дню + перенос дедлайна), точные skeleton loaders, подписка на SSE.
   - Проверка `npx tsc --noEmit`.
5. **Фаза 5 — Детальная карточка задачи, AI-декомпозиция и уведомления:**
   - Slide-over Drawer задачи: редактирование полей, безопасный Markdown-рендер описания, подзадачи с перетаскиванием и прогресс-баром, кнопка «Разбить с AI» с выбором и добавлением предложений, комментарии с автокомплитом `@user`, вложения/ссылки/выбор обложки, лента Activity Log.
   - Живой колокольчик уведомлений (вкладки «Все» / «Непрочитанные», «Прочитать все», real-time SSE-обновления).
   - Проверка `npx tsc --noEmit`.
6. **Фаза 6 — Аналитика, Команда, Настройки, аудит RBAC и полировка:**
   - Страница аналитики проекта: 4 KPI-карточки (`tabular-nums`, переход в фильтр по клику на «Просрочено») и 4 графика Recharts (Burndown, по статусам, по приоритетам, суточная активность).
   - Страницы «Команда» и «Настройки Workspace», модалки создания нового Workspace и нового проекта.
   - Сквозной аудит прав `VIEWER` на UI и бэкенде (`403`), проверка мобильного адаптива (без горизонтального скролла), финальная проверка `npx tsc --noEmit` и `npm run build`.
