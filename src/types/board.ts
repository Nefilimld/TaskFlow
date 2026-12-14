import type {
  ActivityAction,
  AttachmentType,
  TaskPriority,
  WorkspaceRole,
} from "@prisma/client";

export interface BoardMemberDto {
  id: string;
  name: string;
  username: string;
  image: string | null;
  title: string | null;
  role: WorkspaceRole;
}

export interface BoardTagDto {
  id: string;
  name: string;
  color: string;
}

export interface BoardTaskCardDto {
  id: string;
  projectId: string;
  columnId: string;
  number: number;
  title: string;
  description: string | null;
  priority: TaskPriority;
  position: number;
  dueDate: string | null;
  completedAt: string | null;
  coverUrl: string | null;
  creatorId: string;
  assignees: Array<{
    id: string;
    name: string;
    username: string;
    image: string | null;
    title: string | null;
  }>;
  tags: BoardTagDto[];
  subtaskTotal: number;
  subtaskCompleted: number;
  commentCount: number;
  attachmentCount: number;
}

export interface BoardColumnDto {
  id: string;
  projectId: string;
  name: string;
  color: string;
  position: number;
  isDone: boolean;
  wipLimit: number | null;
  tasks: BoardTaskCardDto[];
}

export interface ProjectBoardSnapshot {
  workspace: {
    id: string;
    name: string;
    slug: string;
  };
  project: {
    id: string;
    name: string;
    key: string;
    color: string;
  };
  currentUserId: string;
  currentRole: WorkspaceRole;
  members: BoardMemberDto[];
  tags: BoardTagDto[];
  columns: BoardColumnDto[];
}

export interface SubtaskDto {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
  position: number;
}

export interface CommentMentionDto {
  id: string;
  name: string;
  username: string;
}

export interface CommentDto {
  id: string;
  taskId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    name: string;
    username: string;
    image: string | null;
    title: string | null;
  };
  mentions: CommentMentionDto[];
}

export interface AttachmentDto {
  id: string;
  taskId: string;
  type: AttachmentType;
  name: string;
  url: string | null;
  downloadUrl: string | null;
  previewUrl: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  domain: string | null;
  isCover: boolean;
  createdAt: string;
  uploader: {
    id: string;
    name: string;
    username: string;
  };
}

export interface ActivityLogDto {
  id: string;
  taskId: string;
  action: ActivityAction;
  metadata: Record<string, unknown>;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    username: string;
    image: string | null;
  };
}

export interface TaskDetailDto {
  id: string;
  projectId: string;
  projectKey: string;
  workspaceId: string;
  workspaceSlug: string;
  columnId: string;
  columnName: string;
  isDone: boolean;
  number: number;
  title: string;
  description: string | null;
  priority: TaskPriority;
  position: number;
  dueDate: string | null;
  completedAt: string | null;
  coverUrl: string | null;
  coverAttachmentId: string | null;
  createdAt: string;
  updatedAt: string;
  creator: {
    id: string;
    name: string;
    username: string;
  };
  assignees: BoardTaskCardDto["assignees"];
  tags: BoardTagDto[];
  subtasks: SubtaskDto[];
  comments: CommentDto[];
  attachments: AttachmentDto[];
  activities: ActivityLogDto[];
}
