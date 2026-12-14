import type { NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";

function isNonEmptyEnv(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function getEnabledOAuthProviders(): {
  google: boolean;
  github: boolean;
  demo: boolean;
} {
  return {
    google:
      isNonEmptyEnv(process.env.AUTH_GOOGLE_ID) &&
      isNonEmptyEnv(process.env.AUTH_GOOGLE_SECRET),
    github:
      isNonEmptyEnv(process.env.AUTH_GITHUB_ID) &&
      isNonEmptyEnv(process.env.AUTH_GITHUB_SECRET),
    demo: process.env.ENABLE_DEMO_LOGIN !== "false",
  };
}

export function buildOAuthProviders(): NextAuthConfig["providers"] {
  const providers: NextAuthConfig["providers"] = [];

  if (
    isNonEmptyEnv(process.env.AUTH_GOOGLE_ID) &&
    isNonEmptyEnv(process.env.AUTH_GOOGLE_SECRET)
  ) {
    providers.push(
      Google({
        clientId: process.env.AUTH_GOOGLE_ID,
        clientSecret: process.env.AUTH_GOOGLE_SECRET,
        allowDangerousEmailAccountLinking: false,
      })
    );
  }

  if (
    isNonEmptyEnv(process.env.AUTH_GITHUB_ID) &&
    isNonEmptyEnv(process.env.AUTH_GITHUB_SECRET)
  ) {
    providers.push(
      GitHub({
        clientId: process.env.AUTH_GITHUB_ID,
        clientSecret: process.env.AUTH_GITHUB_SECRET,
        allowDangerousEmailAccountLinking: false,
      })
    );
  }

  return providers;
}

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  providers: buildOAuthProviders(),
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        if (user.id) {
          token.id = user.id;
        }
        token.username = user.username ?? token.username ?? "user";
        token.title = user.title ?? token.title ?? null;
        token.isDemo = user.isDemo ?? token.isDemo ?? false;
        if (user.name) {
          token.name = user.name;
        }
        if (user.email) {
          token.email = user.email;
        }
        if (user.image !== undefined) {
          token.picture = user.image;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id ?? token.sub ?? "";
        session.user.username = token.username ?? "user";
        session.user.title = token.title ?? null;
        session.user.isDemo = Boolean(token.isDemo);
        if (token.name) {
          session.user.name = token.name;
        }
        if (token.email) {
          session.user.email = token.email;
        }
        if (typeof token.picture === "string") {
          session.user.image = token.picture;
        }
      }
      return session;
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;

      if (
        pathname === "/" ||
        pathname.startsWith("/api/") ||
        pathname === "/login" ||
        pathname === "/register"
      ) {
        return true;
      }

      return Boolean(auth?.user);
    },
  },
};
