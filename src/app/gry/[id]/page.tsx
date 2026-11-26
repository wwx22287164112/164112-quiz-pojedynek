"use client";
// /gry/[id]: the game screen. Lobby: code + "Kopiuj", "Anuluj czekanie na przeciwnika".
// Running / finished game: score, RoundsTable, "Zagraj turę" on your turn and "Poddaj się" (with confirmation).
// Polls every 5 s while the game is running (PLAN section 8).
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button, Card, ListGroup } from "react-bootstrap";
import ConfirmModal from "@/components/ConfirmModal";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import RoundsTable from "@/components/RoundsTable";
import StatusBadge from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useApi } from "@/hooks/useApi";
import { usePolling } from "@/hooks/usePolling";
import { apiFetch, errorMessage } from "@/lib/api/client";
import { copyText } from "@/lib/clipboard";
import { MODE_INFOS, type ModeId } from "@/lib/game-modes/info";
import type { GameView } from "@/lib/games/service";
import { isActive } from "@/lib/games/status";

type Action = "cancel" | "surrender";

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const { data: game, loading, error, reload } = useApi<GameView>(`/api/games/${id}`);
  // the action whose confirmation dialog is open, and whether its request is running
  const [confirming, setConfirming] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);

  usePolling(reload, game ? isActive(game.status) : false);

  if (loading) return <LoadingState />;
  if (!game) return <ErrorAlert message={error} onRetry={reload} />;

  const me = game.players.find((p) => p.id === game.myPlayerId) ?? null;
  const opponent = game.players.find((p) => p.id !== game.myPlayerId) ?? null;

  async function handleCopy() {
    if (await copyText(game!.code)) showToast("Skopiowano kod");
    else showToast("Nie udało się skopiować kodu", "danger");
  }

  // POST /api/games/:id/cancel or /surrender after the confirmation, then show the new state
  async function runAction(action: Action, successMessage: string) {
    setBusy(true);
    try {
      await apiFetch(`/api/games/${id}/${action}`, { method: "POST" });
      showToast(successMessage);
    } catch (e) {
      showToast(errorMessage(e), "danger");
    }
    setBusy(false);
    setConfirming(null);
    await reload();
  }

  // surrender: any participant of a running game, also outside their turn, if the mode allows it
  const canSurrender = game.status === "in_progress" && (MODE_INFOS[game.mode as ModeId]?.canSurrender ?? false);

  return (
    <div className="py-4">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
        <h1 className="mb-0">{game.modeLabel}</h1>
        <StatusBadge perspective={game.perspective} opponentNick={opponent?.nick ?? null} />
      </div>
      <p className="text-body-secondary">Kategoria: {game.categoryName}</p>
      <ErrorAlert message={error} onRetry={reload} />

      {game.status === "waiting" && (
        <Card className="mb-4">
          <Card.Body>
            <Card.Title as="h2" className="h5">
              Kod gry
            </Card.Title>
            <div className="d-flex align-items-center gap-3 mb-2">
              <span className="fs-2 font-monospace fw-bold" data-testid="game-code">
                {game.code}
              </span>
              <Button variant="outline-primary" onClick={handleCopy}>
                Kopiuj
              </Button>
            </div>
            <Card.Text>Przekaż kod przeciwnikowi. Gra zacznie się, gdy dołączy.</Card.Text>
            {/* lazy expiry (PLAN section 6): the server sends the seconds left, refreshed by polling */}
            {game.expiresInSeconds !== null && (
              <Card.Text className="text-body-secondary">
                Gra wygaśnie za {Math.ceil(game.expiresInSeconds / 60)} min
              </Card.Text>
            )}
            {game.isCreator && (
              <Button variant="outline-danger" onClick={() => setConfirming("cancel")}>
                Anuluj czekanie na przeciwnika
              </Button>
            )}
          </Card.Body>
        </Card>
      )}

      {game.status === "waiting" ? (
        <>
          <h2 className="h5">Gracze</h2>
          <ListGroup className="mb-4" style={{ maxWidth: 400 }}>
            {game.players.map((p) => (
              <ListGroup.Item key={p.id}>
                {p.nick}
                {p.seat === 0 && <span className="text-body-secondary"> (twórca)</span>}
              </ListGroup.Item>
            ))}
          </ListGroup>
        </>
      ) : (
        <>
          {me && opponent && (
            <p className="fs-3 fw-bold mb-3" data-testid="score">
              {`${me.nick} ${me.score} : ${opponent.score} ${opponent.nick}`}
            </p>
          )}
          {/* actions of a running game */}
          {(game.perspective === "your_turn" || canSurrender) && (
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              {game.perspective === "your_turn" && (
                <Link className="btn btn-primary btn-lg" href={`/gry/${game.id}/tura`}>
                  Zagraj turę
                </Link>
              )}
              {canSurrender && (
                <Button variant="outline-danger" onClick={() => setConfirming("surrender")}>
                  Poddaj się
                </Button>
              )}
            </div>
          )}
          <h2 className="h5">Rundy</h2>
          <RoundsTable
            rounds={game.rounds}
            players={me && opponent ? [me, opponent] : game.players}
            myPlayerId={game.myPlayerId}
          />
        </>
      )}

      <Link href="/gry">Wróć do listy gier</Link>

      <ConfirmModal
        show={confirming === "cancel"}
        title="Anulować grę?"
        confirmLabel="Anuluj grę"
        cancelLabel="Wróć"
        busy={busy}
        onConfirm={() => runAction("cancel", "Anulowano grę")}
        onCancel={() => setConfirming(null)}
      >
        Gra zostanie anulowana i nikt nie będzie mógł do niej dołączyć.
      </ConfirmModal>

      <ConfirmModal
        show={confirming === "surrender"}
        title="Poddać grę?"
        confirmLabel="Poddaj się"
        cancelLabel="Wróć"
        busy={busy}
        onConfirm={() => runAction("surrender", "Poddano grę")}
        onCancel={() => setConfirming(null)}
      >
        Gra zakończy się, a wygra {opponent?.nick ?? "przeciwnik"}. Tego nie można cofnąć.
      </ConfirmModal>
    </div>
  );
}
