import "server-only";
import NextAuth, { type NextAuthResult } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { sealGitHubToken } from "./github-token";

declare module "next-auth" {
  interface Session {
    /** The user's GitHub token, encrypted for the backend. */
    github?: string;
  }
}

const result: NextAuthResult = NextAuth({
  trustHost: true,
  pages: { signIn: "/sign-in-failed", error: "/sign-in-failed" }, // cancelling at GitHub or Google leads to the first
  providers: [
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    }),
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      if (!account) return token;
      // A stable id: what the user saves is stored under it.
      token.uid = `${account.provider}:${account.providerAccountId}`;
      if (account.provider === "github") {
        // Someone signed in with Google is connecting GitHub: keep their account.
        const current = (await result.auth())?.user;
        if (current?.id?.startsWith("google:")) {
          Object.assign(token, { uid: current.id, name: current.name, email: current.email, picture: current.image });
        }
        token.github = account.access_token && sealGitHubToken(account.access_token, token.uid as string);
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = (token.uid as string | undefined) ?? "";
      session.github = token.github as string | undefined;
      return session;
    },
  },
});

export const { handlers, auth } = result;
