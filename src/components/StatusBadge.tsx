"use client";
// Coloured badge with a game's status: from the current player's perspective ("Twoja tura", "Wygrana"...)
// or, in the admin panel, the plain game status ("W trakcie", "Anulowana"...).
import { Badge } from "react-bootstrap";
import { describePerspective, type Perspective } from "@/lib/games/perspective";
import { GAME_STATUS_LABELS, type GameStatus } from "@/lib/games/status";

type Props = { perspective: Perspective; opponentNick: string | null } | { status: GameStatus };

export default function StatusBadge(props: Props) {
  const { label, bg } =
    "status" in props ? GAME_STATUS_LABELS[props.status] : describePerspective(props.perspective, props.opponentNick);
  return (
    <Badge bg={bg} text={bg === "warning" || bg === "info" ? "dark" : undefined}>
      {label}
    </Badge>
  );
}
