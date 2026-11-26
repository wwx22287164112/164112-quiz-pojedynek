"use client";
// /gry/[id]/tura: playing a turn, one question at a time with a 15 s clock (PLAN section 6).
// The server gives the next unanswered question, so a refresh continues the turn.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, Col, Row } from "react-bootstrap";
import AnswerButton, { type AnswerButtonState } from "@/components/AnswerButton";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import TimerBar from "@/components/TimerBar";
import { useApi } from "@/hooks/useApi";
import { apiFetch, errorMessage } from "@/lib/api/client";
import type { GameView } from "@/lib/games/service";
import type { AnswerKey } from "@/lib/validation/question";
import type { AnswerResult, TurnQuestion } from "@/lib/games/turn";

const ANSWER_SECONDS = 15;

export default function TurnPage() {
  const { id } = useParams<{ id: string }>();
  // after the last question of the round we show the summary instead of asking for a next question
  const [summaryRound, setSummaryRound] = useState<number | null>(null);
  const { data: turn, loading, error, reload } = useApi<TurnQuestion>(summaryRound ? null : `/api/games/${id}/turn`);

  if (summaryRound !== null) return <RoundSummary gameId={id} round={summaryRound} />;
  if (loading) return <LoadingState />;
  if (!turn || error) {
    return (
      <div className="py-4">
        <ErrorAlert message={error} onRetry={reload} />
        <Link href={`/gry/${id}`}>Wróć do gry</Link>
      </div>
    );
  }

  function handleNext() {
    if (turn!.position === turn!.questionsPerRound) setSummaryRound(turn!.roundNumber);
    else reload();
  }

  // key: a new question gets fresh state and a fresh clock
  return <QuestionCard key={turn.roundQuestionId} gameId={id} turn={turn} onNext={handleNext} />;
}

function QuestionCard({ gameId, turn, onNext }: { gameId: string; turn: TurnQuestion; onNext: () => void }) {
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [goingNext, setGoingNext] = useState(false);

  async function submit(chosen: AnswerKey | null) {
    if (sending || result) return;
    setSending(true);
    try {
      const body = { roundQuestionId: turn.roundQuestionId, chosen };
      setResult(await apiFetch<AnswerResult>(`/api/games/${gameId}/answers`, { method: "POST", body }));
    } catch (e) {
      setError(errorMessage(e));
    }
    setSending(false);
  }

  function stateOf(key: AnswerKey): AnswerButtonState {
    if (!result) return "idle";
    if (key === result.correctAnswer) return "correct";
    return key === result.chosen ? "wrong" : "other";
  }

  return (
    <div className="py-4" style={{ maxWidth: 720 }}>
      <p className="text-body-secondary mb-2">
        Runda {turn.roundNumber}, pytanie {turn.position} z {turn.questionsPerRound}
      </p>
      <TimerBar seconds={ANSWER_SECONDS} running={!result && !error} onExpire={() => submit(null)} />
      <Card className="my-3">
        <Card.Body>
          <Card.Title as="h1" className="h4 mb-0">
            {turn.text}
          </Card.Title>
        </Card.Body>
      </Card>
      <Row xs={1} sm={2} className="g-2 mb-3">
        {turn.answers.map((answer) => (
          <Col key={answer.key}>
            <AnswerButton
              text={answer.text}
              state={stateOf(answer.key)}
              disabled={sending || result !== null || error !== null}
              onClick={() => submit(answer.key)}
            />
          </Col>
        ))}
      </Row>

      {error && (
        <>
          <ErrorAlert message={error} />
          <Link href={`/gry/${gameId}`}>Wróć do gry</Link>
        </>
      )}
      {result && (
        <div className="d-flex flex-wrap align-items-center gap-3">
          <Alert variant={result.isCorrect ? "success" : "danger"} className="mb-0 py-2">
            {result.isCorrect ? "Dobrze!" : result.chosen === null ? "Koniec czasu!" : "Źle!"}
          </Alert>
          <Button
            disabled={goingNext}
            onClick={() => {
              setGoingNext(true);
              onNext();
            }}
          >
            Dalej
          </Button>
        </div>
      )}
    </div>
  );
}

/** After the last question: how the round went, read from the game details. */
function RoundSummary({ gameId, round }: { gameId: string; round: number }) {
  const { data: game, loading, error, reload } = useApi<GameView>(`/api/games/${gameId}`);
  if (loading) return <LoadingState />;
  if (!game) return <ErrorAlert message={error} onRetry={reload} />;

  const answers = game.rounds.find((r) => r.number === round)?.results.find((r) => r.playerId === game.myPlayerId)?.answers ?? [];
  const correct = answers.filter(Boolean).length;
  return (
    <div className="py-4">
      <h1 className="h3">Podsumowanie rundy {round}</h1>
      <Card className="my-3" style={{ maxWidth: 400 }} data-testid="round-summary">
        <Card.Body>
          <p className="fs-2 mb-1">
            {answers.map((ok, i) => (
              <span key={i} className={`me-2 ${ok ? "text-success" : "text-danger"}`}>
                {ok ? "✔" : "✘"}
              </span>
            ))}
          </p>
          <Card.Text>
            Poprawne odpowiedzi: {correct} z {answers.length}
          </Card.Text>
        </Card.Body>
      </Card>
      <Link className="btn btn-primary" href={`/gry/${gameId}`}>
        Wróć do gry
      </Link>
    </div>
  );
}
