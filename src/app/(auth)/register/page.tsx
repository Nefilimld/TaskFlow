import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthSplitShell } from "@/features/auth/auth-split-shell";
import { OAuthButtons } from "@/features/auth/oauth-buttons";
import { RegisterForm } from "@/features/auth/register-form";
import { auth } from "@/lib/auth";
import { getEnabledOAuthProviders } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

export default async function RegisterPage() {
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
      // Если БД временно недоступна, позволяем отобразить страницу регистрации
    }
  }

  const providers = getEnabledOAuthProviders();

  return (
    <AuthSplitShell
      title="Создание аккаунта"
      subtitle="Зарегистрируйтесь и получите готовое рабочее пространство со стартовым проектом"
      footer={
        <p className="text-center text-sm text-[var(--color-muted-foreground)]">
          Уже есть аккаунт?{" "}
          <Link
            href="/login"
            className="font-medium text-[var(--color-accent)] transition-colors hover:text-[var(--color-accent-hover)]"
          >
            Войти
          </Link>
        </p>
      }
    >
      <OAuthButtons
        googleEnabled={providers.google}
        githubEnabled={providers.github}
      />
      <RegisterForm />
    </AuthSplitShell>
  );
}
