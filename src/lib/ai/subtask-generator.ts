import { z } from "zod";

export type AiGenerationSource = "gemini" | "openai" | "heuristic";

export interface AiSubtaskGenerationInput {
  taskTitle: string;
  taskDescription: string | null;
  projectName?: string;
  columnName?: string;
  priority?: string;
  existingSubtasks: string[];
}

export interface AiSubtaskGenerationResult {
  suggestions: string[];
  source: AiGenerationSource;
}

const aiResponseSchema = z.object({
  subtasks: z.array(z.string().min(1)).min(1).max(12),
});

function cleanSuggestionText(raw: string): string {
  return raw
    .replace(/^\s*(?:[-*•]+|\d+[.)]|\[\s?[xX]?\s?\])\s*/u, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

export function normalizeSuggestions(
  rawList: string[],
  existingSubtasks: string[],
  maxItems = 7
): string[] {
  const seen = new Set(
    existingSubtasks.map((item) => cleanSuggestionText(item).toLowerCase())
  );
  const result: string[] = [];

  for (const raw of rawList) {
    const cleaned = cleanSuggestionText(raw);
    if (cleaned.length < 4) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= maxItems) break;
  }

  return result;
}

function buildAiPrompt(input: AiSubtaskGenerationInput): string {
  const existingBlock =
    input.existingSubtasks.length > 0
      ? `Уже существующие подзадачи (не повторяй их):\n- ${input.existingSubtasks.join("\n- ")}`
      : "Существующих подзадач пока нет.";

  return [
    "Ты — опытный продакт-менеджер и тимлид. Разбей задачу на 4–7 чётких, практичных, проверяемых подзадач строго на русском языке.",
    "Каждая подзадача должна начинаться с глагола в инфинитиве (например: «Спроектировать...», «Реализовать...», «Проверить...»), без нумерации и без markdown.",
    `Проект: ${input.projectName ?? "TaskFlow"}`,
    input.columnName ? `Текущий статус: ${input.columnName}` : "",
    input.priority ? `Приоритет: ${input.priority}` : "",
    `Заголовок задачи: ${input.taskTitle}`,
    `Описание: ${input.taskDescription?.trim() || "Описание не указано"}`,
    existingBlock,
    'Верни строго JSON формата {"subtasks": ["...", "..."]}.',
  ]
    .filter(Boolean)
    .join("\n");
}

async function generateWithGemini(
  input: AiSubtaskGenerationInput
): Promise<string[] | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: buildAiPrompt(input) }],
            },
          ],
          generationConfig: {
            temperature: 0.35,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                subtasks: {
                  type: "ARRAY",
                  items: { type: "STRING" },
                },
              },
              required: ["subtasks"],
            },
          },
        }),
      }
    );

    if (!response.ok) return null;

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsedJson = JSON.parse(rawText) as unknown;
    const validated = aiResponseSchema.safeParse(parsedJson);
    if (!validated.success) return null;

    const normalized = normalizeSuggestions(
      validated.data.subtasks,
      input.existingSubtasks
    );
    return normalized.length >= 3 ? normalized : null;
  } catch {
    return null;
  }
}

async function generateWithOpenAI(
  input: AiSubtaskGenerationInput
): Promise<string[] | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.35,
        messages: [
          {
            role: "system",
            content:
              "Ты технический продакт-менеджер. Декомпозируешь задачи на 4–7 конкретных подзадач строго на русском языке в формате JSON.",
          },
          {
            role: "user",
            content: buildAiPrompt(input),
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "subtask_decomposition",
            strict: true,
            schema: {
              type: "object",
              properties: {
                subtasks: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["subtasks"],
              additionalProperties: false,
            },
          },
        },
      }),
    });

    if (!response.ok) return null;

    const payload = (await response.json()) as {
      choices?: Array<{
        message?: { content?: string | null };
      }>;
    };

    const rawText = payload.choices?.[0]?.message?.content;
    if (!rawText) return null;

    const parsedJson = JSON.parse(rawText) as unknown;
    const validated = aiResponseSchema.safeParse(parsedJson);
    if (!validated.success) return null;

    const normalized = normalizeSuggestions(
      validated.data.subtasks,
      input.existingSubtasks
    );
    return normalized.length >= 3 ? normalized : null;
  } catch {
    return null;
  }
}

interface HeuristicRule {
  keywords: RegExp;
  steps: string[];
}

const HEURISTIC_RULES: HeuristicRule[] = [
  {
    keywords:
      /дизайн|макет|ui|ux|интерфейс|редизайн|экран|кнопк|адаптив|верстк|вёрстк|компонент|лендинг|фигма|figma|стил/iu,
    steps: [
      "Собрать референсы и зафиксировать состояния интерфейса (пустое, загрузка, ошибка)",
      "Подготовить адаптивную сетку и компоненты согласно токенам дизайн-системы",
      "Настроить микровзаимодействия, hover/focus-состояния и контрастность текста",
      "Проверить отображение на ширинах 375px, 768px и 1440px без горизонтального скролла",
    ],
  },
  {
    keywords:
      /api|бэкенд|backend|эндпоинт|маршрут|роут|сервер|sse|real-?time|вебхук|webhook|интеграц|запрос/iu,
    steps: [
      "Описать контракт запроса/ответа и схему валидации входных данных через Zod",
      "Реализовать серверный обработчик с проверкой авторизации и прав доступа RBAC",
      "Добавить обработку граничных ошибок, защиту от дублей и публикацию событий",
      "Проверить эндпоинт на корректные HTTP-коды и отсутствие утечек лишних полей",
    ],
  },
  {
    keywords:
      /бд|база|prisma|схем|миграц|таблиц|индекс|seed|sql|postgres/iu,
    steps: [
      "Спроектировать изменения модели данных, связей и каскадных правил удаления",
      "Добавить индексы под частые фильтры и отчёты, обновить схему Prisma",
      "Обновить seed-скрипт для воспроизводимых тестовых данных и проверить миграцию",
    ],
  },
  {
    keywords:
      /авторизац|auth|вход|регистрац|парол|oauth|rbac|роль|доступ|безопасн|csrf/iu,
    steps: [
      "Проверить валидацию учётных данных и безопасное хранение сессии",
      "Настроить матрицу прав доступа на уровне интерфейса и серверных API-проверок",
      "Протестировать сценарии отказа в доступе (401/403) для роли Наблюдатель",
    ],
  },
  {
    keywords:
      /доск|kanban|канбан|dnd|drag|перетаск|колонк|календар|таблиц|спис|фильтр/iu,
    steps: [
      "Синхронизировать фильтрацию и локальное состояние с URL-параметрами",
      "Реализовать Optimistic UI при изменениях с автоматическим откатом при ошибке",
      "Проверить порядок сортировки после перезагрузки страницы и на мобильных экранах",
    ],
  },
  {
    keywords:
      /аналитик|график|статистик|метрик|дашборд|burndown|kpi|отчёт|отчет/iu,
    steps: [
      "Агрегировать исходные метрики и временные ряды по выбранному периоду",
      "Настроить визуализацию графиков, тултипы и табличное выравнивание чисел",
      "Добавить skeleton-заглушки и обработку пустого состояния при отсутствии задач",
    ],
  },
  {
    keywords:
      /баг|ошибк|исправ|фикс|fix|падает|регресс|тормоз|оптимиз|производител|кэш/iu,
    steps: [
      "Воспроизвести проблему локально и зафиксировать точные шаги и условия проявления",
      "Найти корневую причину в коде/запросах и устранить её без побочных эффектов",
      "Добавить проверку граничного случая и убедиться в отсутствии регрессии",
    ],
  },
  {
    keywords:
      /маркетинг|релиз|запуск|кампани|пост|лендинг|презентац|анонс|контент|seo|стать/iu,
    steps: [
      "Согласовать ключевое сообщение, целевую аудиторию и формат материалов",
      "Подготовить черновик текста, визуальные иллюстрации и призывы к действию",
      "Настроить аналитику переходов и провести финальную вычитку перед публикацией",
      "Опубликовать материалы по графику и собрать первые показатели вовлечённости",
    ],
  },
  {
    keywords:
      /ai|ии|нейросет|llm|gemini|openai|промпт|генерац|декомпозиц/iu,
    steps: [
      "Сформировать структурированный промпт и строгую JSON-схему ответа модели",
      "Реализовать резервный эвристический режим на случай отсутствия API-ключа",
      "Добавить предпросмотр сгенерированных вариантов с выбором перед сохранением",
    ],
  },
  {
    keywords: /тест|qa|провер|покрыт|e2e|документац|инструкц/iu,
    steps: [
      "Составить чек-лист позитивных и негативных сценариев проверки",
      "Прогнать проверку типов, сборку и ключевые пользовательские маршруты",
      "Зафиксировать результаты проверки и обновить сопутствующую документацию",
    ],
  },
];

function extractExplicitSteps(description: string | null): string[] {
  if (!description) return [];
  const lines = description.split(/\r?\n/);
  const extracted: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(?:[-*•]|\d+[.)]|\[\s?[xX]?\s?\])\s+\S+/u.test(trimmed)) {
      const cleaned = cleanSuggestionText(trimmed);
      if (cleaned.length >= 6) {
        extracted.push(cleaned);
      }
    }
  }

  return extracted;
}

export function generateHeuristicSubtasks(
  input: AiSubtaskGenerationInput
): string[] {
  const combinedText = `${input.taskTitle} ${input.taskDescription ?? ""}`.trim();
  const candidates: string[] = [];

  candidates.push(...extractExplicitSteps(input.taskDescription));

  for (const rule of HEURISTIC_RULES) {
    if (rule.keywords.test(combinedText)) {
      candidates.push(...rule.steps);
    }
  }

  const shortTitle = input.taskTitle.trim().slice(0, 80);
  const genericFallbacks = [
    `Уточнить требования и критерии приёмки по задаче «${shortTitle}»`,
    "Подготовить план реализации и оценить зависимости с другими задачами проекта",
    `Реализовать основной функционал для «${shortTitle}»`,
    "Обработать граничные состояния: загрузку, пустой результат и ошибки ввода",
    "Провести самопроверку, ревью изменений и обновить статус задачи",
    "Проверить корректность отображения и уведомлений после выполнения",
  ];

  candidates.push(...genericFallbacks);

  const normalized = normalizeSuggestions(candidates, input.existingSubtasks, 6);
  if (normalized.length >= 4) {
    return normalized;
  }

  const backupVariants = [
    "Согласовать детали реализации с командой проекта",
    "Проверить совместимость изменений на тестовых данных",
    "Подготовить короткое резюме результатов в комментариях к задаче",
    "Подтвердить готовность задачи и перевести её в следующий этап",
  ];

  return normalizeSuggestions(
    [...normalized, ...backupVariants],
    input.existingSubtasks,
    6
  );
}

export async function generateSubtaskSuggestions(
  input: AiSubtaskGenerationInput
): Promise<AiSubtaskGenerationResult> {
  const geminiResult = await generateWithGemini(input);
  if (geminiResult) {
    return { suggestions: geminiResult, source: "gemini" };
  }

  const openAiResult = await generateWithOpenAI(input);
  if (openAiResult) {
    return { suggestions: openAiResult, source: "openai" };
  }

  return {
    suggestions: generateHeuristicSubtasks(input),
    source: "heuristic",
  };
}
