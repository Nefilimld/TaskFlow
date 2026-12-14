export type AnalyticsRange = "7d" | "14d" | "30d";

export type PriorityKey = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export interface AnalyticsKpiDto {
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  inProgressTasks: number;
  overdueTasks: number;
  dueSoonTasks: number;
  velocityPerWeek: number;
  previousVelocityPerWeek: number;
  velocityDelta: number;
}

export interface BurndownPointDto {
  date: string;
  label: string;
  ideal: number;
  actual: number;
  completedOnDay: number;
}

export interface StatusDistributionPointDto {
  columnId: string;
  name: string;
  color: string;
  isDone: boolean;
  count: number;
  share: number;
}

export interface PriorityDistributionPointDto {
  priority: PriorityKey;
  label: string;
  color: string;
  count: number;
  share: number;
}

export interface AssigneeWorkloadPointDto {
  userId: string;
  name: string;
  avatarUrl: string | null;
  active: number;
  completed: number;
  overdue: number;
  total: number;
}

export interface ProjectAnalyticsDto {
  projectId: string;
  range: AnalyticsRange;
  generatedAt: string;
  kpis: AnalyticsKpiDto;
  burndown: BurndownPointDto[];
  byStatus: StatusDistributionPointDto[];
  byPriority: PriorityDistributionPointDto[];
  byAssignee: AssigneeWorkloadPointDto[];
}
