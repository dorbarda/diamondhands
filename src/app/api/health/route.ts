import { NextResponse } from "next/server";
import { getGameStore } from "@/lib/store/game-store";
import { isSupabaseConfigured } from "@/lib/store/supabase";

const BOOT_MS = Date.now();

export async function GET() {
  const store = getGameStore();
  return NextResponse.json({
    ok: true,
    service: "diamondhands",
    uptimeSec: Math.floor((Date.now() - BOOT_MS) / 1000),
    onlineCount: store.getOnlineCount(),
    storage: isSupabaseConfigured() ? "supabase+local" : "local",
    timestamp: new Date().toISOString(),
  });
}
