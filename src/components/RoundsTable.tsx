"use client";
// Results of every round per player: ✔ correct, ✘ wrong, – not played yet, ? hidden
// (the opponent's round stays hidden until you play it yourself, PLAN section 3).
import { Table } from "react-bootstrap";
import type { GamePlayerView, RoundView } from "@/lib/games/service";

type Props = {
  rounds: RoundView[];
  /** column order, e.g. me first */
  players: GamePlayerView[];
  myPlayerId: number;
};

function ResultMarks({ answers, hidden, count }: { answers: boolean[]; hidden: boolean; count: number }) {
  if (hidden) {
    return (
      <span className="text-body-secondary" title="Zobaczysz po rozegraniu tej rundy">
        ? ? ?
      </span>
    );
  }
  return (
    <span className="d-inline-flex gap-2">
      {Array.from({ length: count }, (_, i) =>
        i < answers.length ? (
          <span key={i} className={answers[i] ? "text-success" : "text-danger"} aria-label={answers[i] ? "dobrze" : "źle"}>
            {answers[i] ? "✔" : "✘"}
          </span>
        ) : (
          <span key={i} className="text-body-secondary" aria-label="jeszcze nie grano">
            –
          </span>
        ),
      )}
    </span>
  );
}

export default function RoundsTable({ rounds, players, myPlayerId }: Props) {
  return (
    <Table bordered className="text-center align-middle" style={{ maxWidth: 500 }} data-testid="rounds-table">
      <thead>
        <tr>
          <th scope="col">Runda</th>
          {players.map((p) => (
            <th scope="col" key={p.id}>
              {p.id === myPlayerId ? "Ty" : p.nick}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rounds.map((round) => (
          <tr key={round.number}>
            <th scope="row">{round.number}</th>
            {players.map((p) => {
              const result = round.results.find((r) => r.playerId === p.id);
              return (
                <td key={p.id}>
                  <ResultMarks
                    answers={result?.answers ?? []}
                    hidden={result?.hidden ?? false}
                    count={round.questions.length}
                  />
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
