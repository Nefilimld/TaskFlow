"use client";

import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerSchema } from "@/lib/validations/auth";

interface RegisterFieldErrors {
  name?: string;
  email?: string;
  password?: string;
  workspaceName?: string;
}

interface RegisterApiErrorPayload {
  error?: {
    message?: string;
    details?: Record<string, string[]>;
  };
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = registerSchema.safeParse({
      name,
      email,
      password,
      workspaceName,
    });

    if (!parsed.success) {
      const nextErrors: RegisterFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "name" && !nextErrors.name) {
          nextErrors.name = issue.message;
        } else if (key === "email" && !nextErrors.email) {
          nextErrors.email = issue.message;
        } else if (key === "password" && !nextErrors.password) {
          nextErrors.password = issue.message;
        } else if (key === "workspaceName" && !nextErrors.workspaceName) {
          nextErrors.workspaceName = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (!response.ok) {
        const payload = (await response
          .json()
          .catch(() => ({}))) as RegisterApiErrorPayload;

        const details = payload.error?.details;
        if (details) {
          setFieldErrors({
            name: details.name?.[0],
            email: details.email?.[0],
            password: details.password?.[0],
            workspaceName: details.workspaceName?.[0],
          });
        }
        setFormError(
          payload.error?.message ?? "Не удалось завершить регистрацию"
        );
        setIsSubmitting(false);
        return;
      }

      const signInResult = await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });

      if (!signInResult || signInResult.error) {
        toast.success("Аккаунт создан. Теперь выполните вход");
        router.push("/login");
        return;
      }

      toast.success("Аккаунт и рабочее пространство созданы");
      router.push("/app");
      router.refresh();
    } catch {
      setFormError("Не удалось подключиться к серверу");
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-priority-critical-text)]"
        >
          {formError}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="register-name">Имя и фамилия</Label>
        <Input
          id="register-name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Например, Алексей Смирнов"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(fieldErrors.name)}
          disabled={isSubmitting}
        />
        {fieldErrors.name && (
          <p className="text-xs text-[var(--color-priority-critical-text)]">
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="register-email">Электронная почта</Label>
        <Input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="alexey@company.ru"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(fieldErrors.email)}
          disabled={isSubmitting}
        />
        {fieldErrors.email && (
          <p className="text-xs text-[var(--color-priority-critical-text)]">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="register-password">Пароль</Label>
        <div className="relative">
          <Input
            id="register-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Минимум 8 символов"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            disabled={isSubmitting}
            className="pr-10"
          />
          <button
            type="button"
            aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--color-subtle-foreground)] transition-colors hover:text-[var(--color-foreground)] cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
        {fieldErrors.password && (
          <p className="text-xs text-[var(--color-priority-critical-text)]">
            {fieldErrors.password}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="register-workspace">
          Название рабочего пространства{" "}
          <span className="font-normal text-[var(--color-subtle-foreground)]">
            (необязательно)
          </span>
        </Label>
        <Input
          id="register-workspace"
          name="workspaceName"
          type="text"
          placeholder="Например, Команда Продукта"
          value={workspaceName}
          onChange={(e) => setWorkspaceName(e.target.value)}
          aria-invalid={Boolean(fieldErrors.workspaceName)}
          disabled={isSubmitting}
        />
        {fieldErrors.workspaceName && (
          <p className="text-xs text-[var(--color-priority-critical-text)]">
            {fieldErrors.workspaceName}
          </p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Создание аккаунта...
          </>
        ) : (
          <>
            <UserPlus className="h-4 w-4" />
            Создать аккаунт
          </>
        )}
      </Button>
    </form>
  );
}
