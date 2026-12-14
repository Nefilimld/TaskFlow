import {
  ActivityAction,
  AttachmentType,
  NotificationType,
  Prisma,
  PrismaClient,
  TaskPriority,
  WorkspaceRole,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = ["TaskFlow", "2026", "!"].join("");

function daysAgo(days: number, hours = 12): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hours, 0, 0, 0);
  return date;
}

function hoursFromNow(hours: number): Date {
  const date = new Date();
  date.setTime(date.getTime() + hours * 60 * 60 * 1000);
  return date;
}

function daysFromNow(days: number, hours = 18): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hours, 0, 0, 0);
  return date;
}

function dayStamp(date: Date): string {
  return date.toISOString().slice(0, 10);
}

interface SeedTaskSpec {
  id: string;
  projectKey: "TF" | "MOB" | "MKT" | "PER";
  columnSlot: 0 | 1 | 2 | 3 | 4;
  number: number;
  title: string;
  description: string;
  priority: TaskPriority;
  position: number;
  dueDate: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  coverUrl: string | null;
  creatorKey: UserKey;
  assigneeKeys: readonly UserKey[];
  tagKeys: readonly TagKey[];
  subtasks?: ReadonlyArray<{ title: string; isCompleted: boolean }>;
}

type UserKey = "elena" | "dmitry" | "anna" | "maxim" | "olga";
type TagKey =
  | "frontend"
  | "backend"
  | "design"
  | "release"
  | "bug"
  | "analytics"
  | "ux"
  | "idea"
  | "learning";

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // 1. Рабочие пространства
  const workspaces = await Promise.all([
    prisma.workspace.upsert({
      where: { id: "ws_flowforge" },
      update: {
        name: "FlowForge Studio",
        slug: "flowforge-studio",
        accentColor: "#5B5CE6",
        logoText: "FF",
      },
      create: {
        id: "ws_flowforge",
        name: "FlowForge Studio",
        slug: "flowforge-studio",
        accentColor: "#5B5CE6",
        logoText: "FF",
      },
    }),
    prisma.workspace.upsert({
      where: { id: "ws_personal" },
      update: {
        name: "Личные проекты",
        slug: "personal-projects",
        accentColor: "#0D9488",
        logoText: "ЛП",
      },
      create: {
        id: "ws_personal",
        name: "Личные проекты",
        slug: "personal-projects",
        accentColor: "#0D9488",
        logoText: "ЛП",
      },
    }),
  ]);

  // 2. Пользователи (5 профилей)
  const userConfigs: Record<
    UserKey,
    {
      id: string;
      name: string;
      username: string;
      email: string;
      title: string;
      role: WorkspaceRole;
      defaultWorkspaceId: string;
    }
  > = {
    elena: {
      id: "usr_elena",
      name: "Елена Соколова",
      username: "elena",
      email: "admin@taskflow.ru",
      title: "Руководитель продукта",
      role: WorkspaceRole.ADMIN,
      defaultWorkspaceId: "ws_flowforge",
    },
    dmitry: {
      id: "usr_dmitry",
      name: "Дмитрий Волков",
      username: "dmitry",
      email: "manager@taskflow.ru",
      title: "Технический менеджер",
      role: WorkspaceRole.MANAGER,
      defaultWorkspaceId: "ws_flowforge",
    },
    anna: {
      id: "usr_anna",
      name: "Анна Морозова",
      username: "anna",
      email: "member@taskflow.ru",
      title: "Продуктовый дизайнер",
      role: WorkspaceRole.MEMBER,
      defaultWorkspaceId: "ws_flowforge",
    },
    maxim: {
      id: "usr_maxim",
      name: "Максим Орлов",
      username: "maxim",
      email: "dev@taskflow.ru",
      title: "Full-stack разработчик",
      role: WorkspaceRole.MEMBER,
      defaultWorkspaceId: "ws_flowforge",
    },
    olga: {
      id: "usr_olga",
      name: "Ольга Кузнецова",
      username: "olga",
      email: "viewer@taskflow.ru",
      title: "Бизнес-аналитик",
      role: WorkspaceRole.VIEWER,
      defaultWorkspaceId: "ws_flowforge",
    },
  };

  const userIds: Record<UserKey, string> = {
    elena: "usr_elena",
    dmitry: "usr_dmitry",
    anna: "usr_anna",
    maxim: "usr_maxim",
    olga: "usr_olga",
  };

  for (const cfg of Object.values(userConfigs)) {
    await prisma.user.upsert({
      where: { id: cfg.id },
      update: {
        name: cfg.name,
        username: cfg.username,
        email: cfg.email,
        title: cfg.title,
        passwordHash,
        isDemo: true,
        defaultWorkspaceId: cfg.defaultWorkspaceId,
      },
      create: {
        id: cfg.id,
        name: cfg.name,
        username: cfg.username,
        email: cfg.email,
        title: cfg.title,
        passwordHash,
        isDemo: true,
        defaultWorkspaceId: cfg.defaultWorkspaceId,
      },
    });

    await prisma.workspaceMember.upsert({
      where: {
        workspaceId_userId: {
          workspaceId: "ws_flowforge",
          userId: cfg.id,
        },
      },
      update: { role: cfg.role },
      create: {
        id: `wm_ff_${cfg.username}`,
        workspaceId: "ws_flowforge",
        userId: cfg.id,
        role: cfg.role,
      },
    });
  }

  // Личное пространство для Елены и Дмитрия (для проверки переключения Workspace)
  await prisma.workspaceMember.upsert({
    where: {
      workspaceId_userId: {
        workspaceId: "ws_personal",
        userId: userIds.elena,
      },
    },
    update: { role: WorkspaceRole.ADMIN },
    create: {
      id: "wm_per_elena",
      workspaceId: "ws_personal",
      userId: userIds.elena,
      role: WorkspaceRole.ADMIN,
    },
  });

  await prisma.workspaceMember.upsert({
    where: {
      workspaceId_userId: {
        workspaceId: "ws_personal",
        userId: userIds.dmitry,
      },
    },
    update: { role: WorkspaceRole.MEMBER },
    create: {
      id: "wm_per_dmitry",
      workspaceId: "ws_personal",
      userId: userIds.dmitry,
      role: WorkspaceRole.MEMBER,
    },
  });

  // 3. Теги
  const tagSpecs: Record<
    TagKey,
    { id: string; workspaceId: string; name: string; color: string }
  > = {
    frontend: {
      id: "tag_frontend",
      workspaceId: "ws_flowforge",
      name: "Фронтенд",
      color: "#5B5CE6",
    },
    backend: {
      id: "tag_backend",
      workspaceId: "ws_flowforge",
      name: "Бэкенд",
      color: "#0284C7",
    },
    design: {
      id: "tag_design",
      workspaceId: "ws_flowforge",
      name: "Дизайн",
      color: "#0D9488",
    },
    release: {
      id: "tag_release",
      workspaceId: "ws_flowforge",
      name: "Релиз",
      color: "#DC6803",
    },
    bug: {
      id: "tag_bug",
      workspaceId: "ws_flowforge",
      name: "Баг",
      color: "#D92D20",
    },
    analytics: {
      id: "tag_analytics",
      workspaceId: "ws_flowforge",
      name: "Аналитика",
      color: "#475467",
    },
    ux: {
      id: "tag_ux",
      workspaceId: "ws_flowforge",
      name: "UX",
      color: "#E04F16",
    },
    idea: {
      id: "tag_idea",
      workspaceId: "ws_personal",
      name: "Идея",
      color: "#0D9488",
    },
    learning: {
      id: "tag_learning",
      workspaceId: "ws_personal",
      name: "Исследование",
      color: "#5B5CE6",
    },
  };

  for (const tag of Object.values(tagSpecs)) {
    await prisma.tag.upsert({
      where: { id: tag.id },
      update: { name: tag.name, color: tag.color },
      create: tag,
    });
  }

  // 4. Проекты и колонки
  const projectConfigs: Record<
    "TF" | "MOB" | "MKT" | "PER",
    {
      id: string;
      workspaceId: string;
      name: string;
      key: "TF" | "MOB" | "MKT" | "PER";
      description: string;
      color: string;
      taskCounter: number;
      startDate: Date;
      targetDate: Date;
      createdById: string;
    }
  > = {
    TF: {
      id: "prj_tf",
      workspaceId: "ws_flowforge",
      name: "Запуск SaaS TaskFlow",
      key: "TF",
      description:
        "Основной релиз веб-платформы: Kanban, real-time синхронизация, AI-декомпозиция и командная аналитика.",
      color: "#5B5CE6",
      taskCounter: 12,
      startDate: daysAgo(14),
      targetDate: daysFromNow(14),
      createdById: userIds.elena,
    },
    MOB: {
      id: "prj_mob",
      workspaceId: "ws_flowforge",
      name: "Редизайн мобильного приложения",
      key: "MOB",
      description:
        "Адаптивная навигация, быстрые жесты работы с карточками и обновлённая палитра приоритетов.",
      color: "#0284C7",
      taskCounter: 8,
      startDate: daysAgo(14),
      targetDate: daysFromNow(21),
      createdById: userIds.dmitry,
    },
    MKT: {
      id: "prj_mkt",
      workspaceId: "ws_flowforge",
      name: "Маркетинг и релиз Q4",
      key: "MKT",
      description:
        "Подготовка продуктовых материалов, клиентских кейсов, вебинара и документации онбординга.",
      color: "#DC6803",
      taskCounter: 7,
      startDate: daysAgo(12),
      targetDate: daysFromNow(18),
      createdById: userIds.elena,
    },
    PER: {
      id: "prj_per",
      workspaceId: "ws_personal",
      name: "Идеи и заметки",
      key: "PER",
      description:
        "Личный список гипотез по продукту, сценариев автоматизации и заметок к интервью с клиентами.",
      color: "#0D9488",
      taskCounter: 3,
      startDate: daysAgo(10),
      targetDate: daysFromNow(20),
      createdById: userIds.elena,
    },
  };

  const columnTemplates = [
    { name: "Бэклог", color: "#667085", position: 0, isDone: false, wipLimit: null },
    { name: "К выполнению", color: "#0284C7", position: 1, isDone: false, wipLimit: null },
    { name: "В работе", color: "#5B5CE6", position: 2, isDone: false, wipLimit: 5 },
    { name: "На ревью", color: "#DC6803", position: 3, isDone: false, wipLimit: 4 },
    { name: "Готово", color: "#067647", position: 4, isDone: true, wipLimit: null },
  ] as const;

  const columnIdMap: Record<"TF" | "MOB" | "MKT" | "PER", string[]> = {
    TF: [],
    MOB: [],
    MKT: [],
    PER: [],
  };

  for (const proj of Object.values(projectConfigs)) {
    await prisma.project.upsert({
      where: { id: proj.id },
      update: {
        name: proj.name,
        key: proj.key,
        description: proj.description,
        color: proj.color,
        taskCounter: proj.taskCounter,
        startDate: proj.startDate,
        targetDate: proj.targetDate,
      },
      create: proj,
    });

    for (const col of columnTemplates) {
      const colId = `col_${proj.key.toLowerCase()}_${col.position}`;
      await prisma.boardColumn.upsert({
        where: { id: colId },
        update: {
          name: col.name,
          color: col.color,
          position: col.position,
          isDone: col.isDone,
          wipLimit: col.wipLimit,
        },
        create: {
          id: colId,
          projectId: proj.id,
          name: col.name,
          color: col.color,
          position: col.position,
          isDone: col.isDone,
          wipLimit: col.wipLimit,
        },
      });
      columnIdMap[proj.key].push(colId);
    }
  }

  // 5. 30 задач с богатым наполнением за последние 14 дней
  const taskSpecs: ReadonlyArray<SeedTaskSpec> = [
    // Проект TF (12 задач)
    {
      id: "tsk_tf_1",
      projectKey: "TF",
      columnSlot: 4,
      number: 1,
      title: "Проектирование Prisma-схемы и матрицы RBAC",
      description:
        "Нормализованная структура PostgreSQL для рабочих пространств, колонок, задач и ролевой модели `ADMIN / MANAGER / MEMBER / VIEWER`.",
      priority: TaskPriority.CRITICAL,
      position: 0,
      dueDate: daysAgo(11),
      completedAt: daysAgo(13, 17),
      createdAt: daysAgo(14),
      coverUrl: "/covers/taskflow-architecture.png",
      creatorKey: "elena",
      assigneeKeys: ["maxim", "dmitry"],
      tagKeys: ["backend"],
      subtasks: [
        { title: "Описать связи Workspace и ролей", isCompleted: true },
        { title: "Добавить индексы для доски и аналитики", isCompleted: true },
        { title: "Проверить каскадное удаление колонок", isCompleted: true },
      ],
    },
    {
      id: "tsk_tf_2",
      projectKey: "TF",
      columnSlot: 4,
      number: 2,
      title: "Авторизация Auth.js v5 и быстрый демо-вход",
      description:
        "Реализация входа по email и паролю, условного подключения Google/GitHub и безопасного демо-провайдера по ролям.",
      priority: TaskPriority.HIGH,
      position: 1,
      dueDate: daysAgo(9),
      completedAt: daysAgo(11, 16),
      createdAt: daysAgo(14),
      coverUrl: null,
      creatorKey: "dmitry",
      assigneeKeys: ["maxim"],
      tagKeys: ["backend", "release"],
      subtasks: [
        { title: "Разделить Edge и Node конфигурации", isCompleted: true },
        { title: "Реализовать API регистрации с личным Workspace", isCompleted: true },
        { title: "Добавить rate-limit на регистрацию", isCompleted: true },
      ],
    },
    {
      id: "tsk_tf_3",
      projectKey: "TF",
      columnSlot: 4,
      number: 3,
      title: "Сборка дизайн-токенов Taskmanly и типографики",
      description:
        "Настройка палитры поверхностей `#F7F8FA / #FFFFFF`, акцентного индиго `#5B5CE6` и шрифтов Onest с `tabular-nums`.",
      priority: TaskPriority.HIGH,
      position: 2,
      dueDate: daysAgo(7),
      completedAt: daysAgo(8, 18),
      createdAt: daysAgo(13),
      coverUrl: "/covers/design-system.png",
      creatorKey: "anna",
      assigneeKeys: ["anna"],
      tagKeys: ["design", "frontend"],
      subtasks: [
        { title: "Зафиксировать пастельные бейджи приоритетов", isCompleted: true },
        { title: "Настроить многослойные тени карточек", isCompleted: true },
        { title: "Проверить контраст текста на светлом фоне", isCompleted: true },
      ],
    },
    {
      id: "tsk_tf_4",
      projectKey: "TF",
      columnSlot: 4,
      number: 4,
      title: "Защищённое хранилище вложений с проверкой magic bytes",
      description:
        "Адаптер `LocalStorageAdapter` с проверкой сигнатур файлов, лимитом 10 МБ и выдачей через авторизованный роут.",
      priority: TaskPriority.MEDIUM,
      position: 3,
      dueDate: daysAgo(4),
      completedAt: daysAgo(5, 15),
      createdAt: daysAgo(12),
      coverUrl: null,
      creatorKey: "dmitry",
      assigneeKeys: ["maxim", "dmitry"],
      tagKeys: ["backend"],
      subtasks: [
        { title: "Проверить сигнатуры PNG, JPEG, WEBP и PDF", isCompleted: true },
        { title: "Заблокировать загрузку SVG для защиты от XSS", isCompleted: true },
      ],
    },
    {
      id: "tsk_tf_5",
      projectKey: "TF",
      columnSlot: 4,
      number: 5,
      title: "Транзакционное перемещение карточек и пересчёт позиций",
      description:
        "Атомарный endpoint `/api/tasks/[taskId]/move` с автоматическим обновлением `completedAt` по флагу колонки `isDone`.",
      priority: TaskPriority.CRITICAL,
      position: 4,
      dueDate: daysAgo(1),
      completedAt: daysAgo(2, 19),
      createdAt: daysAgo(11),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["maxim"],
      tagKeys: ["backend", "frontend"],
      subtasks: [
        { title: "Синхронизировать порядок внутри одной колонки", isCompleted: true },
        { title: "Записывать событие TASK_MOVED в ActivityLog", isCompleted: true },
        { title: "Сбрасывать completedAt при возврате из Готово", isCompleted: true },
      ],
    },
    {
      id: "tsk_tf_6",
      projectKey: "TF",
      columnSlot: 3,
      number: 6,
      title: "Real-time синхронизация доски через SSE и подавление эха",
      description:
        "Шина событий на `globalThis` с heartbeat-пингами каждые 25 секунд и фильтрацией собственных optimistic-мутаций по `X-Client-Mutation-Id`.",
      priority: TaskPriority.CRITICAL,
      position: 0,
      dueDate: hoursFromNow(8),
      completedAt: null,
      createdAt: daysAgo(9),
      coverUrl: "/covers/taskflow-architecture.png",
      creatorKey: "dmitry",
      assigneeKeys: ["maxim", "dmitry"],
      tagKeys: ["backend", "frontend"],
      subtasks: [
        { title: "Реализовать EventEmitter-шину для проектов", isCompleted: true },
        { title: "Подключить экспоненциальный reconnect на клиенте", isCompleted: true },
        { title: "Проверить синхронизацию между двумя вкладками", isCompleted: false },
      ],
    },
    {
      id: "tsk_tf_7",
      projectKey: "TF",
      columnSlot: 3,
      number: 7,
      title: "Интерактивный Drag-and-Drop карточек и колонок",
      description:
        "Настройка `@dnd-kit/core` и `@dnd-kit/sortable` с наклоном карточки при перетаскивании, полупрозрачным placeholder и мгновенным откатом при ошибке.",
      priority: TaskPriority.HIGH,
      position: 1,
      dueDate: daysAgo(2),
      completedAt: null,
      createdAt: daysAgo(8),
      coverUrl: null,
      creatorKey: "anna",
      assigneeKeys: ["anna", "maxim"],
      tagKeys: ["frontend", "ux"],
      subtasks: [
        { title: "Настроить DragOverlay с углом 1.5 градуса", isCompleted: true },
        { title: "Добавить сортировку колонок для менеджеров", isCompleted: true },
        { title: "Проверить доступность перетаскивания с клавиатуры", isCompleted: false },
        { title: "Отключить DnD для роли Наблюдатель", isCompleted: false },
      ],
    },
    {
      id: "tsk_tf_8",
      projectKey: "TF",
      columnSlot: 2,
      number: 8,
      title: "Детальная панель задачи и автокомплит упоминаний @user",
      description:
        "Slide-over Drawer с редактированием описания в Markdown, чек-листом подзадач, лентой истории и выбором участников по символу `@`.",
      priority: TaskPriority.HIGH,
      position: 0,
      dueDate: hoursFromNow(18),
      completedAt: null,
      createdAt: daysAgo(7),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["anna", "maxim"],
      tagKeys: ["frontend", "ux"],
      subtasks: [
        { title: "Собрать выпадающий список участников на @", isCompleted: true },
        { title: "Подключить безопасный рендер Markdown", isCompleted: true },
        { title: "Добавить кнопку выбора изображения обложкой", isCompleted: false },
        { title: "Подключить переупорядочивание подзадач", isCompleted: false },
      ],
    },
    {
      id: "tsk_tf_9",
      projectKey: "TF",
      columnSlot: 2,
      number: 9,
      title: "AI-декомпозиция задачи и умный fallback на русском",
      description:
        "Эндпоинт `/api/ai/subtasks` с поддержкой Gemini / OpenAI и встроенным контекстным генератором на русском при отсутствии API-ключей.",
      priority: TaskPriority.MEDIUM,
      position: 1,
      dueDate: daysFromNow(3),
      completedAt: null,
      createdAt: daysAgo(6),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["maxim"],
      tagKeys: ["backend", "release"],
      subtasks: [
        { title: "Добавить Zod-валидацию JSON-ответа моделей", isCompleted: true },
        { title: "Описать эвристики по доменам задач", isCompleted: false },
        { title: "Реализовать выбор чекбоксов перед добавлением", isCompleted: false },
      ],
    },
    {
      id: "tsk_tf_10",
      projectKey: "TF",
      columnSlot: 1,
      number: 10,
      title: "Графики аналитики Burndown и KPI проекта",
      description:
        "Расчёт идеальной и фактической кривой сгорания, распределение по статусам и приоритетам в Recharts с фильтром по периоду.",
      priority: TaskPriority.MEDIUM,
      position: 0,
      dueDate: daysFromNow(6),
      completedAt: null,
      createdAt: daysAgo(5),
      coverUrl: null,
      creatorKey: "dmitry",
      assigneeKeys: ["olga", "maxim"],
      tagKeys: ["analytics", "frontend"],
    },
    {
      id: "tsk_tf_11",
      projectKey: "TF",
      columnSlot: 1,
      number: 11,
      title: "Исправить обрезку длинных названий тегов в узких колонках",
      description:
        "При ширине экрана 1024px длинные названия тегов выходят за пределы верхней строки карточки.",
      priority: TaskPriority.LOW,
      position: 1,
      dueDate: daysFromNow(8),
      completedAt: null,
      createdAt: daysAgo(4),
      coverUrl: null,
      creatorKey: "anna",
      assigneeKeys: ["anna"],
      tagKeys: ["bug", "frontend"],
    },
    {
      id: "tsk_tf_12",
      projectKey: "TF",
      columnSlot: 0,
      number: 12,
      title: "Сводка недельной скорости команды и экспорт отчёта",
      description:
        "Подготовка расчёта средней скорости закрытия задач за последние 4 недели для отчётов руководству.",
      priority: TaskPriority.LOW,
      position: 0,
      dueDate: daysFromNow(14),
      completedAt: null,
      createdAt: daysAgo(2),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["dmitry"],
      tagKeys: ["analytics"],
    },

    // Проект MOB (8 задач)
    {
      id: "tsk_mob_1",
      projectKey: "MOB",
      columnSlot: 4,
      number: 1,
      title: "Аудит сценариев навигации на экранах 375px",
      description:
        "Проверка доступности основных действий одной рукой и сокращение вложенности экранов фильтрации.",
      priority: TaskPriority.HIGH,
      position: 0,
      dueDate: daysAgo(10),
      completedAt: daysAgo(10, 14),
      createdAt: daysAgo(14),
      coverUrl: "/covers/mobile-navigation.png",
      creatorKey: "anna",
      assigneeKeys: ["anna"],
      tagKeys: ["ux", "design"],
    },
    {
      id: "tsk_mob_2",
      projectKey: "MOB",
      columnSlot: 4,
      number: 2,
      title: "Выдвижной Drawer меню проектов для мобильной версии",
      description:
        "Плавное открытие и закрытие навигации с блокировкой прокрутки фона и быстрым переключением Workspace.",
      priority: TaskPriority.MEDIUM,
      position: 1,
      dueDate: daysAgo(6),
      completedAt: daysAgo(6, 18),
      createdAt: daysAgo(12),
      coverUrl: null,
      creatorKey: "dmitry",
      assigneeKeys: ["maxim", "anna"],
      tagKeys: ["frontend", "ux"],
    },
    {
      id: "tsk_mob_3",
      projectKey: "MOB",
      columnSlot: 4,
      number: 3,
      title: "Адаптивные компактные карточки задач с обложками",
      description:
        "Оптимизация высоты превью-обложек 16:9 и расположения аватаров на узких вьюпортах.",
      priority: TaskPriority.MEDIUM,
      position: 2,
      dueDate: daysAgo(3),
      completedAt: daysAgo(3, 19),
      createdAt: daysAgo(10),
      coverUrl: "/covers/design-system.png",
      creatorKey: "anna",
      assigneeKeys: ["anna"],
      tagKeys: ["design"],
    },
    {
      id: "tsk_mob_4",
      projectKey: "MOB",
      columnSlot: 3,
      number: 4,
      title: "Жест быстрого свайпа для отметки подзадач",
      description:
        "Прототип тактильного переключения статуса подзадач с возможностью отмены действия.",
      priority: TaskPriority.HIGH,
      position: 0,
      dueDate: daysAgo(1),
      completedAt: null,
      createdAt: daysAgo(7),
      coverUrl: null,
      creatorKey: "anna",
      assigneeKeys: ["anna", "maxim"],
      tagKeys: ["ux", "frontend"],
      subtasks: [
        { title: "Настроить порог срабатывания свайпа", isCompleted: true },
        { title: "Добавить виброотклик на поддерживаемых устройствах", isCompleted: false },
        { title: "Протестировать на iOS Safari и Chrome Android", isCompleted: false },
      ],
    },
    {
      id: "tsk_mob_5",
      projectKey: "MOB",
      columnSlot: 2,
      number: 5,
      title: "Календарь дедлайнов в недельном режиме для планшетов",
      description:
        "Горизонтальная лента дней недели с перетаскиванием срока выполнения и быстрым созданием задачи по клику на дату.",
      priority: TaskPriority.HIGH,
      position: 0,
      dueDate: daysFromNow(2),
      completedAt: null,
      createdAt: daysAgo(6),
      coverUrl: "/covers/mobile-navigation.png",
      creatorKey: "dmitry",
      assigneeKeys: ["maxim"],
      tagKeys: ["frontend"],
    },
    {
      id: "tsk_mob_6",
      projectKey: "MOB",
      columnSlot: 2,
      number: 6,
      title: "Фикс перекрытия нижнего тоста клавиатурой на Android",
      description:
        "При открытии экранной клавиатуры в комментарии уведомления `sonner` частично перекрывают кнопку отправки.",
      priority: TaskPriority.CRITICAL,
      position: 1,
      dueDate: daysAgo(3),
      completedAt: null,
      createdAt: daysAgo(5),
      coverUrl: null,
      creatorKey: "dmitry",
      assigneeKeys: ["maxim"],
      tagKeys: ["bug", "frontend"],
    },
    {
      id: "tsk_mob_7",
      projectKey: "MOB",
      columnSlot: 1,
      number: 7,
      title: "Оффлайн-черновик комментария при потере сети",
      description:
        "Временное сохранение текста комментария в `sessionStorage` до восстановления соединения.",
      priority: TaskPriority.LOW,
      position: 0,
      dueDate: daysFromNow(9),
      completedAt: null,
      createdAt: daysAgo(4),
      coverUrl: null,
      creatorKey: "maxim",
      assigneeKeys: ["maxim"],
      tagKeys: ["frontend", "ux"],
    },
    {
      id: "tsk_mob_8",
      projectKey: "MOB",
      columnSlot: 0,
      number: 8,
      title: "Поддержка системной печати представления «Список»",
      description:
        "Чистые стили `@media print` для экспорта списка задач спринта в PDF из браузера.",
      priority: TaskPriority.LOW,
      position: 0,
      dueDate: daysFromNow(16),
      completedAt: null,
      createdAt: daysAgo(1),
      coverUrl: null,
      creatorKey: "anna",
      assigneeKeys: ["anna"],
      tagKeys: ["design"],
    },

    // Проект MKT (7 задач)
    {
      id: "tsk_mkt_1",
      projectKey: "MKT",
      columnSlot: 4,
      number: 1,
      title: "Утвердить позиционирование релиза Q4 для продуктовых команд",
      description:
        "Финализация ключевых тезисов лендинга, акцента на скорости Kanban и прозрачной аналитике.",
      priority: TaskPriority.HIGH,
      position: 0,
      dueDate: daysAgo(12),
      completedAt: daysAgo(12, 17),
      createdAt: daysAgo(14),
      coverUrl: "/covers/q4-release.png",
      creatorKey: "elena",
      assigneeKeys: ["elena"],
      tagKeys: ["release"],
    },
    {
      id: "tsk_mkt_2",
      projectKey: "MKT",
      columnSlot: 4,
      number: 2,
      title: "Собрать серию скриншотов доски и графиков для обзора",
      description:
        "Подготовка визуальных материалов с реалистичными русскоязычными проектами без тестовых заглушек.",
      priority: TaskPriority.MEDIUM,
      position: 1,
      dueDate: daysAgo(7),
      completedAt: daysAgo(7, 15),
      createdAt: daysAgo(11),
      coverUrl: "/covers/design-system.png",
      creatorKey: "elena",
      assigneeKeys: ["anna", "elena"],
      tagKeys: ["design", "release"],
    },
    {
      id: "tsk_mkt_3",
      projectKey: "MKT",
      columnSlot: 4,
      number: 3,
      title: "Сценарий онбординга новой команды за 5 минут",
      description:
        "Пошаговая памятка: создание пространства, приглашение участников, настройка колонок и первые задачи.",
      priority: TaskPriority.MEDIUM,
      position: 2,
      dueDate: daysAgo(1),
      completedAt: daysAgo(1, 16),
      createdAt: daysAgo(9),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["elena", "dmitry"],
      tagKeys: ["ux", "release"],
    },
    {
      id: "tsk_mkt_4",
      projectKey: "MKT",
      columnSlot: 3,
      number: 4,
      title: "Подготовка клиентского кейса студии разработки",
      description:
        "Интервью с руководителем команды, сбор метрик сокращения просроченных задач после перехода на TaskFlow.",
      priority: TaskPriority.HIGH,
      position: 0,
      dueDate: daysFromNow(1),
      completedAt: null,
      createdAt: daysAgo(6),
      coverUrl: "/covers/q4-release.png",
      creatorKey: "elena",
      assigneeKeys: ["elena", "olga"],
      tagKeys: ["analytics", "release"],
      subtasks: [
        { title: "Согласовать вопросы с клиентом", isCompleted: true },
        { title: "Свести показатели до и после внедрения", isCompleted: true },
        { title: "Оформить финальную верстку статьи", isCompleted: false },
      ],
    },
    {
      id: "tsk_mkt_5",
      projectKey: "MKT",
      columnSlot: 2,
      number: 5,
      title: "Программа открытого вебинара по планированию спринтов",
      description:
        "Структура демонстрации Kanban-доски, разбора задач через AI и контроля рисков на Burndown.",
      priority: TaskPriority.MEDIUM,
      position: 0,
      dueDate: daysFromNow(4),
      completedAt: null,
      createdAt: daysAgo(5),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["elena", "dmitry"],
      tagKeys: ["release"],
    },
    {
      id: "tsk_mkt_6",
      projectKey: "MKT",
      columnSlot: 1,
      number: 6,
      title: "Синхронизировать UTM-разметку регистраций с аналитикой",
      description:
        "Передача источника перехода в отчёты по новым рабочим пространствам.",
      priority: TaskPriority.MEDIUM,
      position: 0,
      dueDate: daysFromNow(7),
      completedAt: null,
      createdAt: daysAgo(3),
      coverUrl: null,
      creatorKey: "dmitry",
      assigneeKeys: ["olga", "maxim"],
      tagKeys: ["analytics", "backend"],
    },
    {
      id: "tsk_mkt_7",
      projectKey: "MKT",
      columnSlot: 0,
      number: 7,
      title: "Шаблон чек-листа запуска продукта для новых пользователей",
      description:
        "Набор готовых задач для маркетинговых и продуктовых команд в новом Workspace.",
      priority: TaskPriority.LOW,
      position: 0,
      dueDate: daysFromNow(15),
      completedAt: null,
      createdAt: daysAgo(2),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["anna"],
      tagKeys: ["ux"],
    },

    // Проект PER (3 задачи во втором Workspace)
    {
      id: "tsk_per_1",
      projectKey: "PER",
      columnSlot: 4,
      number: 1,
      title: "Собрать заметки по итогам интервью с тимлидами",
      description:
        "Систематизация повторяющихся болей в планировании релизов и распределении нагрузки.",
      priority: TaskPriority.MEDIUM,
      position: 0,
      dueDate: daysAgo(4),
      completedAt: daysAgo(4, 17),
      createdAt: daysAgo(10),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["elena"],
      tagKeys: ["learning"],
    },
    {
      id: "tsk_per_2",
      projectKey: "PER",
      columnSlot: 2,
      number: 2,
      title: "Проработать сценарий автоматического архивирования старых спринтов",
      description:
        "Правила переноса завершённых задач старше 90 дней в архивный реестр без потери статистики.",
      priority: TaskPriority.HIGH,
      position: 0,
      dueDate: daysFromNow(5),
      completedAt: null,
      createdAt: daysAgo(6),
      coverUrl: "/covers/taskflow-architecture.png",
      creatorKey: "elena",
      assigneeKeys: ["elena", "dmitry"],
      tagKeys: ["idea"],
      subtasks: [
        { title: "Определить критерии архивации", isCompleted: true },
        { title: "Проверить влияние на график Burndown", isCompleted: false },
      ],
    },
    {
      id: "tsk_per_3",
      projectKey: "PER",
      columnSlot: 1,
      number: 3,
      title: "Список горячих клавиш для быстрого создания задач",
      description:
        "Комбинации клавиш для создания задачи, переключения видов и открытия поиска.",
      priority: TaskPriority.LOW,
      position: 0,
      dueDate: daysFromNow(12),
      completedAt: null,
      createdAt: daysAgo(3),
      coverUrl: null,
      creatorKey: "elena",
      assigneeKeys: ["elena"],
      tagKeys: ["idea"],
    },
  ];

  const taskProjectIdMap: Record<string, string> = {};
  const taskTitleMap: Record<string, string> = {};
  const taskLinkMap: Record<string, string> = {};

  for (const spec of taskSpecs) {
    const proj = projectConfigs[spec.projectKey];
    const ws = proj.workspaceId === "ws_flowforge" ? "flowforge-studio" : "personal-projects";
    const columnId = columnIdMap[spec.projectKey][spec.columnSlot]!;

    taskProjectIdMap[spec.id] = proj.id;
    taskTitleMap[spec.id] = `${proj.key}-${spec.number} ${spec.title}`;
    taskLinkMap[spec.id] = `/w/${ws}/projects/${proj.key}/board?task=${proj.key}-${spec.number}`;

    await prisma.task.upsert({
      where: { id: spec.id },
      update: {
        projectId: proj.id,
        columnId,
        number: spec.number,
        title: spec.title,
        description: spec.description,
        priority: spec.priority,
        position: spec.position,
        dueDate: spec.dueDate,
        completedAt: spec.completedAt,
        coverUrl: spec.coverUrl,
        creatorId: userIds[spec.creatorKey],
      },
      create: {
        id: spec.id,
        projectId: proj.id,
        columnId,
        number: spec.number,
        title: spec.title,
        description: spec.description,
        priority: spec.priority,
        position: spec.position,
        dueDate: spec.dueDate,
        completedAt: spec.completedAt,
        coverUrl: spec.coverUrl,
        creatorId: userIds[spec.creatorKey],
        createdAt: spec.createdAt,
      },
    });

    await prisma.taskAssignee.createMany({
      data: spec.assigneeKeys.map((key) => ({
        taskId: spec.id,
        userId: userIds[key],
      })),
      skipDuplicates: true,
    });

    await prisma.taskTag.createMany({
      data: spec.tagKeys.map((key) => ({
        taskId: spec.id,
        tagId: tagSpecs[key].id,
      })),
      skipDuplicates: true,
    });

    if (spec.subtasks && spec.subtasks.length > 0) {
      for (let idx = 0; idx < spec.subtasks.length; idx += 1) {
        const sub = spec.subtasks[idx]!;
        await prisma.subtask.upsert({
          where: { id: `sub_${spec.id}_${idx}` },
          update: {
            title: sub.title,
            isCompleted: sub.isCompleted,
            position: idx,
          },
          create: {
            id: `sub_${spec.id}_${idx}`,
            taskId: spec.id,
            title: sub.title,
            isCompleted: sub.isCompleted,
            position: idx,
          },
        });
      }
    }
  }

  // 6. Комментарии с @упоминаниями
  const commentSpecs: ReadonlyArray<{
    id: string;
    taskId: string;
    authorKey: UserKey;
    body: string;
    mentionKeys: readonly UserKey[];
    createdAt: Date;
  }> = [
    {
      id: "cmt_1",
      taskId: "tsk_tf_6",
      authorKey: "dmitry",
      body: "@maxim проверь, пожалуйста, что при переподключении SSE клиент не дублирует уже применённую карточку.",
      mentionKeys: ["maxim"],
      createdAt: daysAgo(2, 11),
    },
    {
      id: "cmt_2",
      taskId: "tsk_tf_6",
      authorKey: "maxim",
      body: "@dmitry добавил фильтр по заголовку X-Client-Mutation-Id, сейчас прогоняем тест в двух соседних вкладках.",
      mentionKeys: ["dmitry"],
      createdAt: daysAgo(2, 14),
    },
    {
      id: "cmt_3",
      taskId: "tsk_tf_7",
      authorKey: "anna",
      body: "@maxim обрати внимание на угол наклона 1.5deg при захвате карточки — в макете тень чуть мягче.",
      mentionKeys: ["maxim"],
      createdAt: daysAgo(3, 16),
    },
    {
      id: "cmt_4",
      taskId: "tsk_tf_7",
      authorKey: "elena",
      body: "@anna @dmitry для роли Наблюдатель перетаскивание должно быть полностью заблокировано на клиенте и на API.",
      mentionKeys: ["anna", "dmitry"],
      createdAt: daysAgo(1, 10),
    },
    {
      id: "cmt_5",
      taskId: "tsk_tf_8",
      authorKey: "anna",
      body: "@maxim подготовила состояния выпадающего списка @упоминаний и пустые заглушки для вложений.",
      mentionKeys: ["maxim"],
      createdAt: daysAgo(2, 17),
    },
    {
      id: "cmt_6",
      taskId: "tsk_tf_9",
      authorKey: "elena",
      body: "@maxim важно, чтобы генератор подзадач работал без ключей Gemini и OpenAI и выдавал осмысленные шаги на русском.",
      mentionKeys: ["maxim"],
      createdAt: daysAgo(3, 12),
    },
    {
      id: "cmt_7",
      taskId: "tsk_tf_10",
      authorKey: "olga",
      body: "@dmitry сверила формулу идеальной линии сгорания за 14 дней — при возврате задачи из Готово она корректно возвращается в остаток.",
      mentionKeys: ["dmitry"],
      createdAt: daysAgo(1, 15),
    },
    {
      id: "cmt_8",
      taskId: "tsk_mob_4",
      authorKey: "anna",
      body: "@maxim добавила спецификацию порогов свайпа в макете мобильной версии.",
      mentionKeys: ["maxim"],
      createdAt: daysAgo(2, 13),
    },
    {
      id: "cmt_9",
      taskId: "tsk_mob_6",
      authorKey: "dmitry",
      body: "@maxim @anna это критичный дефект для мобильных пользователей, прошу поднять приоритет в сегодняшнем спринте.",
      mentionKeys: ["maxim", "anna"],
      createdAt: daysAgo(1, 9),
    },
    {
      id: "cmt_10",
      taskId: "tsk_mkt_4",
      authorKey: "elena",
      body: "@olga пришли, пожалуйста, финальные цифры по скорости закрытия задач до конца дня.",
      mentionKeys: ["olga"],
      createdAt: daysAgo(1, 12),
    },
    {
      id: "cmt_11",
      taskId: "tsk_mkt_5",
      authorKey: "dmitry",
      body: "@elena включил в демо-сценарий вебинара блок по декомпозиции и календарю дедлайнов.",
      mentionKeys: ["elena"],
      createdAt: daysAgo(2, 16),
    },
    {
      id: "cmt_12",
      taskId: "tsk_per_2",
      authorKey: "elena",
      body: "@dmitry обсудим архивирование на следующей архитектурной встрече.",
      mentionKeys: ["dmitry"],
      createdAt: daysAgo(1, 18),
    },
  ];

  for (const cmt of commentSpecs) {
    await prisma.comment.upsert({
      where: { id: cmt.id },
      update: { body: cmt.body },
      create: {
        id: cmt.id,
        taskId: cmt.taskId,
        authorId: userIds[cmt.authorKey],
        body: cmt.body,
        createdAt: cmt.createdAt,
      },
    });

    await prisma.commentMention.createMany({
      data: cmt.mentionKeys.map((key) => ({
        commentId: cmt.id,
        userId: userIds[key],
      })),
      skipDuplicates: true,
    });
  }

  // 7. Вложения-ссылки
  const attachmentSpecs: ReadonlyArray<{
    id: string;
    taskId: string;
    uploaderKey: UserKey;
    name: string;
    url: string;
    domain: string;
  }> = [
    {
      id: "att_1",
      taskId: "tsk_tf_1",
      uploaderKey: "maxim",
      name: "Спецификация БД и RBAC",
      url: "https://www.prisma.io/docs/orm/prisma-schema",
      domain: "prisma.io",
    },
    {
      id: "att_2",
      taskId: "tsk_tf_3",
      uploaderKey: "anna",
      name: "Ориентир Taskmanly на Dribbble",
      url: "https://dribbble.com/shots/popular/product-design",
      domain: "dribbble.com",
    },
    {
      id: "att_3",
      taskId: "tsk_tf_6",
      uploaderKey: "maxim",
      name: "MDN: Server-Sent Events API",
      url: "https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events",
      domain: "developer.mozilla.org",
    },
    {
      id: "att_4",
      taskId: "tsk_tf_7",
      uploaderKey: "anna",
      name: "Документация @dnd-kit Sortable",
      url: "https://docs.dndkit.com/presets/sortable",
      domain: "docs.dndkit.com",
    },
    {
      id: "att_5",
      taskId: "tsk_tf_10",
      uploaderKey: "olga",
      name: "Гайд по диаграммам Recharts",
      url: "https://recharts.org/en-US/api",
      domain: "recharts.org",
    },
    {
      id: "att_6",
      taskId: "tsk_mob_1",
      uploaderKey: "anna",
      name: "Гайдлайны мобильной эргономики",
      url: "https://m3.material.io/foundations/layout/applying-layout",
      domain: "m3.material.io",
    },
    {
      id: "att_7",
      taskId: "tsk_mkt_4",
      uploaderKey: "elena",
      name: "Черновик кейса на Notion",
      url: "https://www.notion.so/product",
      domain: "notion.so",
    },
    {
      id: "att_8",
      taskId: "tsk_per_2",
      uploaderKey: "elena",
      name: "Заметки по жизненному циклу спринтов",
      url: "https://linear.app/method",
      domain: "linear.app",
    },
  ];

  for (const att of attachmentSpecs) {
    await prisma.attachment.upsert({
      where: { id: att.id },
      update: {
        name: att.name,
        url: att.url,
        domain: att.domain,
      },
      create: {
        id: att.id,
        taskId: att.taskId,
        uploaderId: userIds[att.uploaderKey],
        type: AttachmentType.LINK,
        name: att.name,
        url: att.url,
        domain: att.domain,
      },
    });
  }

  // 8. История изменений (26 событий за последние 14 дней)
  const activitySpecs: ReadonlyArray<{
    id: string;
    taskId: string;
    actorKey: UserKey;
    action: ActivityAction;
    metadata: Prisma.InputJsonValue;
    createdAt: Date;
  }> = [
    { id: "act_1", taskId: "tsk_tf_1", actorKey: "elena", action: ActivityAction.TASK_CREATED, metadata: { title: "Проектирование Prisma-схемы и матрицы RBAC" }, createdAt: daysAgo(14, 10) },
    { id: "act_2", taskId: "tsk_tf_1", actorKey: "maxim", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(13, 17) },
    { id: "act_3", taskId: "tsk_tf_2", actorKey: "dmitry", action: ActivityAction.TASK_CREATED, metadata: { title: "Авторизация Auth.js v5 и быстрый демо-вход" }, createdAt: daysAgo(14, 11) },
    { id: "act_4", taskId: "tsk_tf_2", actorKey: "maxim", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(11, 16) },
    { id: "act_5", taskId: "tsk_tf_3", actorKey: "anna", action: ActivityAction.COVER_UPDATED, metadata: { coverUrl: "/covers/design-system.png" }, createdAt: daysAgo(12, 13) },
    { id: "act_6", taskId: "tsk_tf_3", actorKey: "anna", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(8, 18) },
    { id: "act_7", taskId: "tsk_tf_4", actorKey: "dmitry", action: ActivityAction.ASSIGNEE_ADDED, metadata: { assignee: "Максим Орлов" }, createdAt: daysAgo(10, 12) },
    { id: "act_8", taskId: "tsk_tf_4", actorKey: "maxim", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(5, 15) },
    { id: "act_9", taskId: "tsk_tf_5", actorKey: "elena", action: ActivityAction.PRIORITY_CHANGED, metadata: { from: "HIGH", to: "CRITICAL" }, createdAt: daysAgo(9, 14) },
    { id: "act_10", taskId: "tsk_tf_5", actorKey: "maxim", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(2, 19) },
    { id: "act_11", taskId: "tsk_tf_6", actorKey: "dmitry", action: ActivityAction.TASK_MOVED, metadata: { fromColumn: "В работе", toColumn: "На ревью" }, createdAt: daysAgo(2, 10) },
    { id: "act_12", taskId: "tsk_tf_6", actorKey: "maxim", action: ActivityAction.COMMENT_ADDED, metadata: { commentId: "cmt_2" }, createdAt: daysAgo(2, 14) },
    { id: "act_13", taskId: "tsk_tf_7", actorKey: "anna", action: ActivityAction.SUBTASK_TOGGLED, metadata: { title: "Настроить DragOverlay с углом 1.5 градуса", isCompleted: true }, createdAt: daysAgo(3, 15) },
    { id: "act_14", taskId: "tsk_tf_7", actorKey: "maxim", action: ActivityAction.TASK_MOVED, metadata: { fromColumn: "В работе", toColumn: "На ревью" }, createdAt: daysAgo(1, 18) },
    { id: "act_15", taskId: "tsk_tf_8", actorKey: "elena", action: ActivityAction.TASK_MOVED, metadata: { fromColumn: "К выполнению", toColumn: "В работе" }, createdAt: daysAgo(4, 11) },
    { id: "act_16", taskId: "tsk_tf_9", actorKey: "maxim", action: ActivityAction.SUBTASK_TOGGLED, metadata: { title: "Добавить Zod-валидацию JSON-ответа моделей", isCompleted: true }, createdAt: daysAgo(2, 16) },
    { id: "act_17", taskId: "tsk_mob_1", actorKey: "anna", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(10, 14) },
    { id: "act_18", taskId: "tsk_mob_2", actorKey: "maxim", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(6, 18) },
    { id: "act_19", taskId: "tsk_mob_3", actorKey: "anna", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(3, 19) },
    { id: "act_20", taskId: "tsk_mob_4", actorKey: "anna", action: ActivityAction.ATTACHMENT_ADDED, metadata: { name: "Пороги свайпа" }, createdAt: daysAgo(2, 13) },
    { id: "act_21", taskId: "tsk_mob_6", actorKey: "dmitry", action: ActivityAction.PRIORITY_CHANGED, metadata: { from: "HIGH", to: "CRITICAL" }, createdAt: daysAgo(1, 9) },
    { id: "act_22", taskId: "tsk_mkt_1", actorKey: "elena", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(12, 17) },
    { id: "act_23", taskId: "tsk_mkt_2", actorKey: "anna", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(7, 15) },
    { id: "act_24", taskId: "tsk_mkt_3", actorKey: "elena", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(1, 16) },
    { id: "act_25", taskId: "tsk_mkt_4", actorKey: "elena", action: ActivityAction.COMMENT_ADDED, metadata: { commentId: "cmt_10" }, createdAt: daysAgo(1, 12) },
    { id: "act_26", taskId: "tsk_per_1", actorKey: "elena", action: ActivityAction.TASK_COMPLETED, metadata: { toColumn: "Готово" }, createdAt: daysAgo(4, 17) },
  ];

  for (const act of activitySpecs) {
    await prisma.activityLog.upsert({
      where: { id: act.id },
      update: {
        action: act.action,
        metadata: act.metadata,
      },
      create: {
        id: act.id,
        taskId: act.taskId,
        actorId: userIds[act.actorKey],
        action: act.action,
        metadata: act.metadata,
        createdAt: act.createdAt,
      },
    });
  }

  // 9. Уведомления (все 4 типа, прочитанные и непрочитанные)
  const todayStamp = dayStamp(new Date());

  const notificationSpecs: ReadonlyArray<{
    id: string;
    userKey: UserKey;
    actorKey: UserKey | null;
    taskId: string;
    type: NotificationType;
    title: string;
    message: string;
    dedupeKey: string | null;
    isRead: boolean;
    createdAt: Date;
  }> = [
    {
      id: "ntf_1",
      userKey: "maxim",
      actorKey: "dmitry",
      taskId: "tsk_tf_6",
      type: NotificationType.COMMENT_MENTION,
      title: "Вас упомянули в комментарии",
      message: "Дмитрий Волков упомянул вас в задаче TF-6",
      dedupeKey: null,
      isRead: false,
      createdAt: daysAgo(2, 11),
    },
    {
      id: "ntf_2",
      userKey: "maxim",
      actorKey: null,
      taskId: "tsk_tf_6",
      type: NotificationType.DEADLINE_SOON,
      title: "Скоро дедлайн",
      message: `До срока по задаче ${taskTitleMap["tsk_tf_6"]} осталось меньше 24 часов`,
      dedupeKey: `soon:tsk_tf_6:${userIds.maxim}:${todayStamp}`,
      isRead: false,
      createdAt: hoursFromNow(-2),
    },
    {
      id: "ntf_3",
      userKey: "anna",
      actorKey: "elena",
      taskId: "tsk_tf_7",
      type: NotificationType.COMMENT_MENTION,
      title: "Вас упомянули в комментарии",
      message: "Елена Соколова упомянула вас в задаче TF-7",
      dedupeKey: null,
      isRead: false,
      createdAt: daysAgo(1, 10),
    },
    {
      id: "ntf_4",
      userKey: "anna",
      actorKey: null,
      taskId: "tsk_tf_7",
      type: NotificationType.DEADLINE_OVERDUE,
      title: "Просрочен дедлайн задачи",
      message: `Задача ${taskTitleMap["tsk_tf_7"]} просрочена`,
      dedupeKey: `overdue:tsk_tf_7:${userIds.anna}:${todayStamp}`,
      isRead: false,
      createdAt: hoursFromNow(-4),
    },
    {
      id: "ntf_5",
      userKey: "maxim",
      actorKey: null,
      taskId: "tsk_mob_6",
      type: NotificationType.DEADLINE_OVERDUE,
      title: "Просрочен дедлайн задачи",
      message: `Задача ${taskTitleMap["tsk_mob_6"]} требует внимания`,
      dedupeKey: `overdue:tsk_mob_6:${userIds.maxim}:${todayStamp}`,
      isRead: false,
      createdAt: hoursFromNow(-3),
    },
    {
      id: "ntf_6",
      userKey: "elena",
      actorKey: "dmitry",
      taskId: "tsk_mkt_5",
      type: NotificationType.COMMENT_MENTION,
      title: "Вас упомянули в комментарии",
      message: "Дмитрий Волков упомянул вас в задаче MKT-5",
      dedupeKey: null,
      isRead: false,
      createdAt: daysAgo(2, 16),
    },
    {
      id: "ntf_7",
      userKey: "dmitry",
      actorKey: "elena",
      taskId: "tsk_per_2",
      type: NotificationType.COMMENT_MENTION,
      title: "Вас упомянули в комментарии",
      message: "Елена Соколова упомянула вас в задаче PER-2",
      dedupeKey: null,
      isRead: false,
      createdAt: daysAgo(1, 18),
    },
    {
      id: "ntf_8",
      userKey: "olga",
      actorKey: "elena",
      taskId: "tsk_mkt_4",
      type: NotificationType.COMMENT_MENTION,
      title: "Вас упомянули в комментарии",
      message: "Елена Соколова упомянула вас в задаче MKT-4",
      dedupeKey: null,
      isRead: false,
      createdAt: daysAgo(1, 12),
    },
    {
      id: "ntf_9",
      userKey: "olga",
      actorKey: "dmitry",
      taskId: "tsk_tf_10",
      type: NotificationType.TASK_ASSIGNED,
      title: "Назначена новая задача",
      message: "Дмитрий Волков назначил вас на задачу TF-10",
      dedupeKey: null,
      isRead: true,
      createdAt: daysAgo(5, 11),
    },
    {
      id: "ntf_10",
      userKey: "anna",
      actorKey: "elena",
      taskId: "tsk_tf_8",
      type: NotificationType.TASK_ASSIGNED,
      title: "Назначена новая задача",
      message: "Елена Соколова назначила вас на задачу TF-8",
      dedupeKey: null,
      isRead: true,
      createdAt: daysAgo(7, 10),
    },
    {
      id: "ntf_11",
      userKey: "dmitry",
      actorKey: null,
      taskId: "tsk_tf_6",
      type: NotificationType.DEADLINE_SOON,
      title: "Скоро дедлайн",
      message: `Срок по задаче ${taskTitleMap["tsk_tf_6"]} истекает в ближайшие 24 часа`,
      dedupeKey: `soon:tsk_tf_6:${userIds.dmitry}:${todayStamp}`,
      isRead: false,
      createdAt: hoursFromNow(-1),
    },
    {
      id: "ntf_12",
      userKey: "elena",
      actorKey: null,
      taskId: "tsk_mkt_4",
      type: NotificationType.DEADLINE_SOON,
      title: "Скоро дедлайн",
      message: `Приближается дедлайн по задаче ${taskTitleMap["tsk_mkt_4"]}`,
      dedupeKey: `soon:tsk_mkt_4:${userIds.elena}:${todayStamp}`,
      isRead: true,
      createdAt: daysAgo(1, 9),
    },
  ];

  for (const ntf of notificationSpecs) {
    await prisma.notification.upsert({
      where: { id: ntf.id },
      update: {
        title: ntf.title,
        message: ntf.message,
        linkUrl: taskLinkMap[ntf.taskId] ?? "/",
      },
      create: {
        id: ntf.id,
        userId: userIds[ntf.userKey],
        actorId: ntf.actorKey ? userIds[ntf.actorKey] : null,
        taskId: ntf.taskId,
        type: ntf.type,
        title: ntf.title,
        message: ntf.message,
        linkUrl: taskLinkMap[ntf.taskId] ?? "/",
        dedupeKey: ntf.dedupeKey,
        isRead: ntf.isRead,
        createdAt: ntf.createdAt,
      },
    });
  }

  console.log("=== TaskFlow Seed завершён успешно ===");
  console.log(`Рабочие пространства: ${workspaces.length}`);
  console.log(`Пользователи: ${Object.keys(userConfigs).length}`);
  console.log(`Проекты: ${Object.keys(projectConfigs).length}`);
  console.log(`Задачи: ${taskSpecs.length}`);
  console.log(`Комментарии: ${commentSpecs.length}`);
  console.log(`События истории: ${activitySpecs.length}`);
  console.log(`Уведомления: ${notificationSpecs.length}`);
  console.log(
    `Тестовый пароль для входа по Email (admin@taskflow.ru / manager@taskflow.ru / member@taskflow.ru / viewer@taskflow.ru): ${DEMO_PASSWORD}`
  );
}

main()
  .catch((error) => {
    console.error("Ошибка выполнения seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
