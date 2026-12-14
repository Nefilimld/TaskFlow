"use client";

import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DemoCtaButton({
  className,
  label = "Попробовать демо в 1 клик",
  variant = "sunrise",
}: {
  className?: string;
  label?: string;
  variant?: "sunrise" | "white";
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  async function handleDemo() {
    setIsLoading(true);
    try {
      const result = await signIn("demo", {
        role: "ADMIN",
        redirect: false,
      });

      if (!result || result.error) {
        toast.info(
          "Демо-база сейчас не подключена — открываем экран входа с выбором роли"
        );
        router.push("/login");
        return;
      }

      toast.success("Добро пожаловать в демо-пространство FlowForge Studio");
      router.push("/app");
      router.refresh();
    } catch {
      router.push("/login");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Button
      type="button"
      size="lg"
      variant={variant === "sunrise" ? "sunrise" : "secondary"}
      disabled={isLoading}
      onClick={() => void handleDemo()}
      className={cn(
        variant === "white" &&
          "rounded-full border border-white/45 bg-white text-[#0F172A] shadow-[0_10px_28px_rgba(15,23,42,0.16)] hover:bg-[#F8FAFC]",
        className
      )}
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Запуск демо...
        </>
      ) : (
        <>
          <Sparkles className="h-4 w-4" />
          <span>{label}</span>
          <ArrowRight className="h-4 w-4" />
        </>
      )}
    </Button>
  );
}
