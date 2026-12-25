import { SignJWT } from "jose";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const LIFETIME_SECONDS = 60 * 60;

/** Who is signed in, plus a short-lived token that proves it to the backend. */
export async function GET() {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return NextResponse.json({ user: null, token: null, expiresAt: 0 });

  const secret = process.env.BACKEND_JWT_SECRET;
  const expiresAt = Math.floor(Date.now() / 1000) + LIFETIME_SECONDS;
  const token = secret
    ? await new SignJWT()
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(user.id)
        .setAudience("repobrain-api")
        .setExpirationTime(expiresAt)
        .sign(new TextEncoder().encode(secret))
    : null;

  return NextResponse.json({
    user: { name: user.name ?? user.email ?? "Account", email: user.email ?? null, image: user.image ?? null },
    token,
    expiresAt: expiresAt * 1000,
  });
}
