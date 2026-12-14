"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  PROJECT_REALTIME_EVENTS,
  type ProjectRealtimeEventPayload,
} from "@/lib/realtime-types";
import { isOwnMutation } from "@/lib/realtime-client";

export type RealtimeStatus = "idle" | "connecting" | "live" | "reconnecting";

export function useProjectRealtime(projectId: string | null): RealtimeStatus {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [status, setStatus] = useState<RealtimeStatus>(
    projectId ? "connecting" : "idle"
  );

  const retryCountRef = useRef(0);
  const hadDisconnectRef = useRef(false);
  const coalesceTimerRef = useRef<number | null>(null);
  const pendingTaskIdsRef = useRef<Set<string>>(new Set());
  const needsRouterRefreshRef = useRef(false);

  useEffect(() => {
    if (!projectId) {
      setStatus("idle");
      return;
    }

    let disposed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;

    const flushInvalidations = () => {
      coalesceTimerRef.current = null;
      void queryClient.invalidateQueries({
        queryKey: ["project-board", projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["project-analytics", projectId],
      });

      const taskIds = Array.from(pendingTaskIdsRef.current);
      pendingTaskIdsRef.current.clear();
      for (const taskId of taskIds) {
        void queryClient.invalidateQueries({
          queryKey: ["task-detail", taskId],
        });
      }

      if (needsRouterRefreshRef.current) {
        needsRouterRefreshRef.current = false;
        router.refresh();
      }
    };

    const scheduleInvalidation = (
      type: string,
      taskId?: string
    ) => {
      if (taskId) {
        pendingTaskIdsRef.current.add(taskId);
      }
      if (
        type === "task.created" ||
        type === "task.moved" ||
        type === "task.deleted" ||
        type.startsWith("column.")
      ) {
        needsRouterRefreshRef.current = true;
      }

      if (coalesceTimerRef.current === null) {
        coalesceTimerRef.current = window.setTimeout(flushInvalidations, 120);
      }
    };

    const connect = () => {
      if (disposed) return;

      setStatus(hadDisconnectRef.current ? "reconnecting" : "connecting");
      const es = new EventSource(`/api/realtime/projects/${projectId}`);
      source = es;

      const handleConnected = () => {
        if (disposed) return;
        const wasDisconnected = hadDisconnectRef.current;
        hadDisconnectRef.current = false;
        retryCountRef.current = 0;
        setStatus("live");

        if (wasDisconnected) {
          void queryClient.invalidateQueries({
            queryKey: ["project-board", projectId],
          });
          void queryClient.invalidateQueries({
            queryKey: ["project-analytics", projectId],
          });
        }
      };

      es.addEventListener("open", handleConnected);
      es.addEventListener("connected", handleConnected);

      const handleProjectEvent = (event: MessageEvent<string>) => {
        if (disposed) return;
        try {
          const payload = JSON.parse(
            event.data
          ) as ProjectRealtimeEventPayload;
          if (isOwnMutation(payload.mutationId)) {
            return;
          }
          scheduleInvalidation(payload.type, payload.taskId);
        } catch {
          scheduleInvalidation("task.updated");
        }
      };

      for (const eventName of PROJECT_REALTIME_EVENTS) {
        es.addEventListener(eventName, handleProjectEvent);
      }

      es.onerror = () => {
        if (disposed) return;
        es.close();
        source = null;
        hadDisconnectRef.current = true;
        setStatus("reconnecting");

        const attempt = retryCountRef.current;
        retryCountRef.current = Math.min(attempt + 1, 6);
        const baseDelay = Math.min(1000 * Math.pow(2, attempt), 20_000);
        const jitter = Math.floor(Math.random() * 400);

        reconnectTimer = window.setTimeout(connect, baseDelay + jitter);
      };
    };

    connect();

    return () => {
      disposed = true;
      if (source) {
        source.close();
      }
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (coalesceTimerRef.current !== null) {
        window.clearTimeout(coalesceTimerRef.current);
      }
    };
  }, [projectId, queryClient, router]);

  return status;
}
