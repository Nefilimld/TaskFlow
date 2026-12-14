import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const CYRILLIC_MAP: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

export function slugifyRu(input: string, fallback = "workspace"): string {
  const normalized = input
    .trim()
    .toLowerCase()
    .split("")
    .map((char) => CYRILLIC_MAP[char] ?? char)
    .join("");

  const slug = normalized
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return slug.length > 0 ? slug : fallback;
}

export function makeLogoText(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);

  if (words.length >= 2) {
    const first = words[0]?.[0] ?? "T";
    const second = words[1]?.[0] ?? "F";
    return `${first}${second}`.toUpperCase();
  }

  const compact = (words[0] ?? "TF").replace(/[^a-zA-Zа-яА-ЯёЁ0-9]/g, "");
  return (compact.slice(0, 2) || "TF").toUpperCase();
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);

  if (parts.length === 0) {
    return "П";
  }

  if (parts.length === 1) {
    return (parts[0]?.slice(0, 2) ?? "П").toUpperCase();
  }

  const first = parts[0]?.[0] ?? "";
  const last = parts[parts.length - 1]?.[0] ?? "";
  return `${first}${last}`.toUpperCase() || "П";
}

export async function generateUniqueUsername(
  baseInput: string,
  exists: (candidate: string) => Promise<boolean>
): Promise<string> {
  const base = slugifyRu(baseInput, "user")
    .replace(/-/g, "_")
    .slice(0, 24);

  if (!(await exists(base))) {
    return base;
  }

  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${base.slice(0, 20)}_${index}`;
    if (!(await exists(candidate))) {
      return candidate;
    }
  }

  return `${base.slice(0, 14)}_${Date.now().toString(36)}`;
}

export async function generateUniqueWorkspaceSlug(
  baseInput: string,
  exists: (candidate: string) => Promise<boolean>
): Promise<string> {
  const base = slugifyRu(baseInput, "workspace").slice(0, 40);

  if (!(await exists(base))) {
    return base;
  }

  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${base.slice(0, 34)}-${index}`;
    if (!(await exists(candidate))) {
      return candidate;
    }
  }

  return `${base.slice(0, 28)}-${Date.now().toString(36)}`;
}
