import { PrismaAdapter } from "@auth/prisma-adapter";
import type { WorkspaceRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import type { Adapter } from "next-auth/adapters";
import Credentials from "next-auth/providers/credentials";
import { authConfig, buildOAuthProviders } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import { generateUniqueUsername } from "@/lib/utils";
import { demoLoginSchema, loginSchema } from "@/lib/validations/auth";
import { createStarterWorkspaceForUser } from "@/lib/workspaces/bootstrap";

export const DEMO_WORKSPACE_SLUG = "flowforge-studio";

const DEMO_ROLE_EMAILS: Record<WorkspaceRole, string> = {
  ADMIN: "admin@taskflow.ru",
  MANAGER: "manager@taskflow.ru",
  MEMBER: "member@taskflow.ru",
  VIEWER: "viewer@taskflow.ru",
};

const credentialsProvider = Credentials({
  id: "credentials",
  name: "Email и пароль",
  credentials: {
    email: { label: "Email", type: "email" },
    password: { label: "Пароль", type: "password" },
  },
  async authorize(rawCredentials) {
    const parsed = loginSchema.safeParse(rawCredentials);
    if (!parsed.success) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        image: true,
        title: true,
        isDemo: true,
        passwordHash: true,
      },
    });

    if (!user?.passwordHash) {
      return null;
    }

    const isPasswordValid = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!isPasswordValid) {
      return null;
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      image: user.image,
      title: user.title,
      isDemo: user.isDemo,
    };
  },
});

const demoProvider = Credentials({
  id: "demo",
  name: "Демо-вход",
  credentials: {
    role: { label: "Роль", type: "text" },
  },
  async authorize(rawCredentials) {
    if (process.env.ENABLE_DEMO_LOGIN === "false") {
      return null;
    }

    const parsed = demoLoginSchema.safeParse(rawCredentials);
    if (!parsed.success) {
      return null;
    }

    const role = parsed.data.role;
    const targetEmail = DEMO_ROLE_EMAILS[role];

    const demoUser = await prisma.user.findFirst({
      where: {
        email: targetEmail,
        isDemo: true,
        memberships: {
          some: {
            role,
            workspace: {
              slug: DEMO_WORKSPACE_SLUG,
            },
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        image: true,
        title: true,
        isDemo: true,
      },
    });

    if (!demoUser) {
      return null;
    }

    return {
      id: demoUser.id,
      name: demoUser.name,
      email: demoUser.email,
      username: demoUser.username,
      image: demoUser.image,
      title: demoUser.title,
      isDemo: demoUser.isDemo,
    };
  },
});

const prismaAdapter = PrismaAdapter(prisma) as Adapter;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: prismaAdapter,
  providers: [
    ...buildOAuthProviders(),
    credentialsProvider,
    ...(process.env.ENABLE_DEMO_LOGIN === "false" ? [] : [demoProvider]),
  ],
  events: {
    async createUser({ user }) {
      if (!user.id) {
        return;
      }

      const existingMembership = await prisma.workspaceMember.findFirst({
        where: { userId: user.id },
        select: { id: true },
      });

      if (existingMembership) {
        return;
      }

      const displayName = user.name?.trim() || "Пользователь";
      const emailLocalPart = user.email?.split("@")[0] ?? displayName;

      await prisma.$transaction(async (tx) => {
        const uniqueUsername = await generateUniqueUsername(
          emailLocalPart,
          async (candidate) => {
            const found = await tx.user.findUnique({
              where: { username: candidate },
              select: { id: true },
            });
            return Boolean(found && found.id !== user.id);
          }
        );

        await tx.user.update({
          where: { id: user.id },
          data: {
            name: displayName,
            username: uniqueUsername,
          },
        });

        await createStarterWorkspaceForUser(tx, {
          userId: user.id as string,
          userName: displayName,
        });
      });
    },
  },
});
