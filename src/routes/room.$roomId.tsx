import { createFileRoute } from "@tanstack/react-router";
import { MeetingRoom } from "@/components/meeting/meeting-room";

export const Route = createFileRoute("/room/$roomId")({
  component: RoomPage,
});

function RoomPage() {
  const { roomId } = Route.useParams();
  return <MeetingRoom roomId={roomId} />;
}
