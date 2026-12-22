import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe NextAuth config. No Prisma adapter, no bcrypt, no Node-only
 * providers here — this file is imported by middleware.ts (edge runtime).
 */
export const authConfig: NextAuthConfig = {
  pages: {
    signIn: "/sign-in",
  },
  session: { strategy: "jwt" },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const pathname = request.nextUrl.pathname;
      const isProtectedArea =
        pathname.startsWith("/dashboard") || pathname.startsWith("/admin");

      if (isProtectedArea) return isLoggedIn;
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.workspaceId = user.workspaceId;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.workspaceId = token.workspaceId as string | undefined;
      }
      return session;
    },
  },
  providers: [],
};
