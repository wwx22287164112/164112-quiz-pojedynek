"use client";
// One game on the /gry list: opponent, category, status and a link to the game screen.
import Link from "next/link";
import { Card } from "react-bootstrap";
import StatusBadge from "@/components/StatusBadge";
import type { Json } from "@/lib/api/client";
import type { GameSummary } from "@/lib/games/service";

export default function GameCard({ game }: { game: Json<GameSummary> }) {
  return (
    <Card className="h-100" data-testid="game-card">
      <Card.Body>
        <Card.Title className="d-flex justify-content-between align-items-start gap-2">
          <Link href={`/gry/${game.id}`} className="stretched-link text-decoration-none">
            {game.opponentNick ? `vs ${game.opponentNick}` : "Bez przeciwnika"}
          </Link>
          <StatusBadge perspective={game.perspective} opponentNick={game.opponentNick} />
        </Card.Title>
        <Card.Text className="text-body-secondary mb-0">
          {game.modeLabel} · {game.categoryName}
          {game.status === "waiting" && (
            <>
              {" "}
              · kod <span className="font-monospace">{game.code}</span>
            </>
          )}
          {game.myScore !== null && game.opponentScore !== null && (
            <>
              {" "}
              · wynik {game.myScore}:{game.opponentScore}
            </>
          )}
        </Card.Text>
      </Card.Body>
    </Card>
  );
}
