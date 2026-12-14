import { handleApiError } from "@/lib/errors";
import { requireProjectAccess } from "@/lib/rbac";
import {
  subscribeProjectEvents,
  type ProjectRealtimeEvent,
} from "@/lib/realtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await context.params;
    await requireProjectAccess(projectId, "workspace:read");

    const encoder = new TextEncoder();
    let cleanupRef: (() => void) | null = null;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;

        const send = (chunk: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            cleanup();
          }
        };

        const sendEvent = (eventName: string, data: unknown) => {
          send(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        const unsubscribe = subscribeProjectEvents(
          projectId,
          (event: ProjectRealtimeEvent) => {
            sendEvent(event.type, event);
          }
        );

        const heartbeatTimer = setInterval(() => {
          send(": ping\n\n");
        }, 25_000);

        const cleanup = () => {
          if (closed) return;
          closed = true;
          clearInterval(heartbeatTimer);
          unsubscribe();
          request.signal.removeEventListener("abort", cleanup);
          try {
            controller.close();
          } catch {
            // Поток уже закрыт
          }
        };

        cleanupRef = cleanup;
        request.signal.addEventListener("abort", cleanup);

        sendEvent("connected", {
          projectId,
          timestamp: new Date().toISOString(),
        });
      },
      cancel() {
        cleanupRef?.();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
