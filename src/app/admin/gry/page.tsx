"use client";
// /admin/gry: all games (code, players, status, last activity) with a status filter, paging and "Anuluj".
import { useState } from "react";
import { Button, Form, Table } from "react-bootstrap";
import ConfirmModal from "@/components/ConfirmModal";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import PaginationBar from "@/components/PaginationBar";
import StatusBadge from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useApi } from "@/hooks/useApi";
import { apiFetch, errorMessage, type Json } from "@/lib/api/client";
import type { Paged } from "@/lib/api/responses";
import type { AdminGameRow } from "@/lib/games/admin";
import { isActive, type GameStatus } from "@/lib/games/status";

type Row = Json<AdminGameRow>;

const FILTERS: { value: GameStatus | ""; label: string }[] = [
  { value: "", label: "Wszystkie" },
  { value: "waiting", label: "Oczekujące" },
  { value: "in_progress", label: "W trakcie" },
  { value: "finished", label: "Zakończone" },
  { value: "expired", label: "Wygasłe" },
  { value: "cancelled", label: "Anulowane" },
];

export default function AdminGamesPage() {
  const [status, setStatus] = useState<GameStatus | "">("");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useApi<Paged<Row>>(`/api/admin/games?status=${status}&page=${page}`);
  const { showToast } = useToast();
  const [toCancel, setToCancel] = useState<Row | null>(null);
  const [cancelling, setCancelling] = useState(false);

  function changeFilter(value: GameStatus | "") {
    setStatus(value);
    setPage(1);
  }

  async function handleCancel() {
    if (!toCancel) return;
    setCancelling(true);
    try {
      await apiFetch(`/api/admin/games/${toCancel.id}/cancel`, { method: "POST" });
      showToast("Anulowano grę");
    } catch (e) {
      // e.g. 409 when the game ended in the meantime
      showToast(errorMessage(e, "Nie udało się anulować gry"), "danger");
    } finally {
      setCancelling(false);
      setToCancel(null);
      await reload();
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 my-3">
        <h1 className="h3 mb-0">Gry</h1>
        <div className="d-flex align-items-end gap-2">
          <Form.Group controlId="status-filter">
            <Form.Label className="small mb-1">Status</Form.Label>
            <Form.Select value={status} onChange={(e) => changeFilter(e.target.value as GameStatus | "")}>
              {FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
          <Button variant="outline-secondary" onClick={reload}>
            Odśwież
          </Button>
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorAlert message={error} onRetry={reload} />
      ) : data && data.items.length === 0 ? (
        <>
          <p className="text-muted">Brak gier.</p>
          {/* e.g. the last page emptied after cancelling: let the admin go back */}
          <PaginationBar page={page} totalPages={Math.max(data.totalPages, page)} onPageChange={setPage} />
        </>
      ) : (
        <>
          <Table responsive hover className="align-middle">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Gracze</th>
                <th>Status</th>
                <th className="d-none d-md-table-cell">Kategoria</th>
                <th className="d-none d-sm-table-cell">Ostatnia aktywność</th>
                <th>Akcje</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((game) => (
                <tr key={game.id}>
                  <td className="font-monospace">{game.code}</td>
                  <td>
                    {game.players.map((p) => (
                      <div key={p.id}>
                        {p.nick} <span className="text-muted small">({p.score} pkt)</span>
                      </div>
                    ))}
                  </td>
                  <td>
                    <StatusBadge status={game.status} />
                  </td>
                  <td className="d-none d-md-table-cell">{game.categoryName}</td>
                  <td className="d-none d-sm-table-cell">{new Date(game.lastActivityAt).toLocaleString("pl-PL")}</td>
                  <td>
                    {isActive(game.status) && (
                      <Button size="sm" variant="outline-danger" onClick={() => setToCancel(game)}>
                        Anuluj
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <PaginationBar page={data?.page ?? 1} totalPages={data?.totalPages ?? 0} onPageChange={setPage} />
        </>
      )}

      <ConfirmModal
        show={toCancel !== null}
        title="Anuluj grę"
        confirmLabel="Anuluj grę"
        cancelLabel="Wróć"
        busy={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setToCancel(null)}
      >
        Czy na pewno anulować grę {toCancel?.code}? Gra zakończy się bez zwycięzcy.
      </ConfirmModal>
    </>
  );
}
