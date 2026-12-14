import {
  getProjectAnalytics,
  parseAnalyticsRange,
} from "@/lib/analytics/queries";
import { handleApiError, jsonSuccess } from "@/lib/errors";
import { requireProjectAccess } from "@/lib/rbac";

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await context.params;
    await requireProjectAccess(projectId, "analytics:read");

    const { searchParams } = new URL(request.url);
    const range = parseAnalyticsRange(searchParams.get("range"));
    const analytics = await getProjectAnalytics(projectId, range);

    return jsonSuccess(analytics);
  } catch (error) {
    return handleApiError(error);
  }
}
