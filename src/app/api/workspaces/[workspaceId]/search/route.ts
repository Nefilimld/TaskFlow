import type { Prisma } from "@prisma/client";
import { handleApiError, jsonSuccess } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireWorkspacePermission } from "@/lib/rbac";

export interface WorkspaceSearchTaskItem {
  id: string;
  number: number;
  title: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  projectKey: string;
  projectName: string;
  projectColor: string;
  columnName: string;
  columnColor: string;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await context.params;
    await requireWorkspacePermission(workspaceId, "workspace:read");

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim().slice(0, 80);

    let where: Prisma.TaskWhereInput;
    let take = 12;

    if (!q) {
      take = 8;
      where = {
        project: { workspaceId, isArchived: false },
        column: { isDone: false },
      };
    } else {
      const orConditions: Prisma.TaskWhereInput[] = [
        { title: { contains: q, mode: "insensitive" } },
      ];

      const keyMatch = /^([A-Za-z0-9]{2,8})-(\d+)$/.exec(q);
      const prefixDashMatch = /^([A-Za-z0-9]{2,8})-$/.exec(q);

      if (keyMatch) {
        const keyPart = keyMatch[1];
        const numPart = Number(keyMatch[2]);
        if (keyPart && Number.isSafeInteger(numPart)) {
          orConditions.push({
            AND: [
              { project: { key: keyPart.toUpperCase() } },
              { number: numPart },
            ],
          });
        }
      } else if (prefixDashMatch) {
        const keyPart = prefixDashMatch[1];
        if (keyPart) {
          orConditions.push({
            project: { key: keyPart.toUpperCase() },
          });
        }
      } else {
        if (/^[A-Za-z]{2,8}$/.test(q)) {
          orConditions.push({
            project: { key: { equals: q.toUpperCase() } },
          });
        }
        if (/^\d+$/.test(q)) {
          const num = Number(q);
          if (Number.isSafeInteger(num)) {
            orConditions.push({ number: num });
          }
        }
      }

      where = {
        project: { workspaceId, isArchived: false },
        OR: orConditions,
      };
    }

    const rows = await prisma.task.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take,
      select: {
        id: true,
        number: true,
        title: true,
        priority: true,
        project: {
          select: {
            key: true,
            name: true,
            color: true,
          },
        },
        column: {
          select: {
            name: true,
            color: true,
          },
        },
      },
    });

    const items: WorkspaceSearchTaskItem[] = rows.map((row) => ({
      id: row.id,
      number: row.number,
      title: row.title,
      priority: row.priority,
      projectKey: row.project.key,
      projectName: row.project.name,
      projectColor: row.project.color,
      columnName: row.column.name,
      columnColor: row.column.color,
    }));

    return jsonSuccess(items);
  } catch (error) {
    return handleApiError(error);
  }
}
