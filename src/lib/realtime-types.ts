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

export interface ProjectRealtimeEventPayload {
  id: string;
  type: ProjectRealtimeEventType;
  projectId: string;
  taskId?: string;
  actorId: string;
  mutationId: string | null;
  timestamp: string;
}
