import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin";
import { getLiveAdminStats } from "@/lib/queries";

export async function GET() {
  const adminId = await requireAdminSession();
  if (!adminId) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const stats = await getLiveAdminStats();
  return NextResponse.json(stats);
}
