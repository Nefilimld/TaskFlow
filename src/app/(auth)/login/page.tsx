import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthSplitShell } from "@/features/auth/auth-split-shell";
import { DemoLoginGrid } from "@/features/auth/demo-login-grid";
import { LoginForm } from "@/features/auth/login-form";
import { OAuthButtons } from "@/features/auth/oauth-buttons";
import { auth } from "@/lib/auth";
import { getEnabledOAuthProviders } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.id) {
    try {
      const existing = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true },
      });
      if (existing) {
        redirect("/app");
      }
    } catch {
      // Если БД временно недоступна, показываем форму входа без падения
    }
  }

  const providers = getEnabledOAuthProviders();

  return (
    <AuthSplitShell
      title="Вход в TaskFlow"
      subtitle="Войдите в рабочее пространство или выберите тестовую роль ниже"
      footer={
        <p className="text-center text-sm text-[var(--color-muted-foreground)]">
          Нет аккаунта?{" "}
          <Link
            href="/register"
            className="font-medium text-[var(--color-accent)] transition-colors hover:text-[var(--color-accent-hover)]"
          >
            Создать рабочее пространство
          </Link>
        </p>
      }
    >
      <OAuthButtons
        googleEnabled={providers.google}
        githubEnabled={providers.github}
      />
      <LoginForm />
      <DemoLoginGrid enabled={providers.demo} />
    </AuthSplitShell>
  );
}
