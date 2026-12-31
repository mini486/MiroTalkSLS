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

/**
 * Creates non-sensitive room metadata through a narrowly-scoped Supabase RPC.
 * Browser clients have no direct SELECT/INSERT access to the rooms table.
 */
export async function createRoomMetadata(input: {
  roomCode: string;
  title?: string;
}): Promise<RoomMetadataResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { configured: false, data: null, error: null };

  const { data, error } = await supabase.rpc("create_room_metadata", {
    p_room_code: normalizeRoomCode(input.roomCode),
    p_title: input.title?.trim() || null,
  });

  const row = Array.isArray(data) ? data[0] : data;
  return {
    configured: true,
    data: (row as RoomMetadata | null) ?? null,
    error: error?.message ?? null,
  };
}
