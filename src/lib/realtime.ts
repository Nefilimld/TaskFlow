import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { prisma } from "@/lib/prisma";

export const PROJECT_REALTIME_EVENTS = [
  "task.created",
  "task.updated",
  "task.moved",
  "task.deleted",
  "column.created",
  "column.updated",
  "column.reordered",
  "column.deleted",
  "subtask.changed",
  "comment.changed",
  "attachment.changed",
  "tag.changed",
] as const;

export type ProjectRealtimeEventType = (typeof PROJECT_REALTIME_EVENTS)[number];

export interface ProjectRealtimeEvent {
  id: string;
  type: ProjectRealtimeEventType;
  projectId: string;
  taskId?: string;
  actorId: string;
  mutationId: string | null;
  timestamp: string;
}

export interface UserNotificationEvent {
  id: string;
  type: "connected" | "notification.created" | "notification.read";
  userId: string;
  unreadDelta?: number;
  timestamp: string;
}

const MUTATION_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

const globalForRealtime = globalThis as unknown as {
  __taskflowRealtimeBus?: EventEmitter;
};

function getRealtimeBus(): EventEmitter {
  if (!globalForRealtime.__taskflowRealtimeBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(0);
    globalForRealtime.__taskflowRealtimeBus = emitter;
  }
  return globalForRealtime.__taskflowRealtimeBus;
}

export function getClientMutationId(request: Request): string | null {
  const raw = request.headers.get("x-client-mutation-id")?.trim();
  if (!raw || !MUTATION_ID_REGEX.test(raw)) {
    return null;
  }
  return raw;
}

export function publishProjectEvent(params: {
  type: ProjectRealtimeEventType;
  projectId: string;
  taskId?: string;
  actorId: string;
  mutationId?: string | null;
}): void {
  const event: ProjectRealtimeEvent = {
    id: crypto.randomUUID(),
    type: params.type,
    projectId: params.projectId,
    taskId: params.taskId,
    actorId: params.actorId,
    mutationId: params.mutationId ?? null,
    timestamp: new Date().toISOString(),
  };

  getRealtimeBus().emit(`project:${params.projectId}`, event);
}

export function subscribeProjectEvents(
  projectId: string,
  listener: (event: ProjectRealtimeEvent) => void
): () => void {
  const bus = getRealtimeBus();
  const channel = `project:${projectId}`;
  bus.on(channel, listener);
  return () => {
    bus.off(channel, listener);
  };
}

export function publishUserNotificationEvent(params: {
  userId: string;
  type: "notification.created" | "notification.read";
  unreadDelta?: number;
}): void {
  const event: UserNotificationEvent = {
    id: crypto.randomUUID(),
    type: params.type,
    userId: params.userId,
    unreadDelta: params.unreadDelta,
    timestamp: new Date().toISOString(),
  };

  getRealtimeBus().emit(`user:${params.userId}`, event);
}

export function publishUserNotificationEvents(
  userIds: ReadonlyArray<string>,
  actorId?: string
): void {
  const uniqueIds = Array.from(new Set(userIds)).filter(
    (id) => id !== actorId
  );
  for (const userId of uniqueIds) {
    publishUserNotificationEvent({
      userId,
      type: "notification.created",
      unreadDelta: 1,
    });
  }
}

export function subscribeUserNotificationEvents(
  userId: string,
  listener: (event: UserNotificationEvent) => void
): () => void {
  const bus = getRealtimeBus();
  const channel = `user:${userId}`;
  bus.on(channel, listener);
  return () => {
    bus.off(channel, listener);
  };
}

export async function publishWorkspaceTagsChanged(
  workspaceId: string,
  actorId: string,
  mutationId?: string | null
): Promise<void> {
  const projects = await prisma.project.findMany({
    where: { workspaceId, isArchived: false },
    select: { id: true },
  });

  for (const project of projects) {
    publishProjectEvent({
      type: "tag.changed",
      projectId: project.id,
      actorId,
      mutationId,
    });
  }
}
