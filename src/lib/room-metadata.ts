import { normalizeRoomCode } from "./room-code";
import { getSupabaseClient } from "./supabase";

export interface RoomMetadata {
  id: string;
  room_code: string;
  title: string | null;
  created_at: string;
}

export interface RoomMetadataResult {
  configured: boolean;
  data: RoomMetadata | null;
  error: string | null;
}

/** Optional repository; the meeting UI does not call it for signaling or chat. */
export async function createRoomMetadata(input: {
  roomCode: string;
  title?: string;
}): Promise<RoomMetadataResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { configured: false, data: null, error: null };

  const { data, error } = await supabase
    .from("rooms")
    .insert({
      room_code: normalizeRoomCode(input.roomCode),
      title: input.title?.trim() || null,
    })
    .select("id, room_code, title, created_at")
    .single();

  return {
    configured: true,
    data: (data as RoomMetadata | null) ?? null,
    error: error?.message ?? null,
  };
}