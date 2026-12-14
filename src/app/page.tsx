import { LandingPage } from "@/features/landing/landing-page";
import { auth } from "@/lib/auth";
import { getEnabledOAuthProviders } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

export default async function PublicHomePage() {
  let isAuthenticated = false;

  const session = await auth();
  if (session?.user?.id) {
    try {
      const existing = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true },
      });
      isAuthenticated = Boolean(existing);
    } catch {
      isAuthenticated = false;
    }
  }

  const providers = getEnabledOAuthProviders();

  return (
    <LandingPage
      isAuthenticated={isAuthenticated}
      demoEnabled={providers.demo}
    />
  );
}
