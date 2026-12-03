import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  return NextResponse.json({
    ecocash: process.env.RESTAURANT_PAYMENT_ECOCASH || null,
    bank: process.env.RESTAURANT_PAYMENT_BANK_DETAILS || null,
  });
}
