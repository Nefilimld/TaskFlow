"use client";

const ownMutationIds = new Set<string>();
const MUTATION_TTL_MS = 30_000;

function generateMutationId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function registerClientMutationId(mutationId: string): void {
  ownMutationIds.add(mutationId);
  if (typeof window !== "undefined") {
    window.setTimeout(() => {
      ownMutationIds.delete(mutationId);
    }, MUTATION_TTL_MS);
  }
}

export function createMutationHeaders(base?: HeadersInit): Headers {
  const headers = new Headers(base);
  const mutationId = generateMutationId();
  registerClientMutationId(mutationId);
  headers.set("X-Client-Mutation-Id", mutationId);
  return headers;
}

export function isOwnMutation(
  mutationId: string | null | undefined
): boolean {
  if (!mutationId) {
    return false;
  }
  return ownMutationIds.has(mutationId);
}
