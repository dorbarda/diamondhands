import { NextResponse } from "next/server";
import { getGameStore } from "@/lib/store/game-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = getGameStore().getPublicDuelResult(id);
  if (!result) {
    return NextResponse.json({ error: "Duel result not found" }, { status: 404 });
  }
  return NextResponse.json({ result });
}
