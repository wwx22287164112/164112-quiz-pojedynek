"use client";
// /gry: my games (polling every 5 s + "Odśwież"), "Nowa gra" and "Dołącz kodem" (PLAN section 8).
import Link from "next/link";
import { Alert, Button, Card, Col, Row } from "react-bootstrap";
import ErrorAlert from "@/components/ErrorAlert";
import GameCard from "@/components/GameCard";
import JoinGameForm from "@/components/JoinGameForm";
import LoadingState from "@/components/LoadingState";
import NewGameForm from "@/components/NewGameForm";
import { useApi } from "@/hooks/useApi";
import { usePolling } from "@/hooks/usePolling";
import type { GameSummary } from "@/lib/games/service";

export default function GamesPage() {
  const { data: games, loading, error, errorStatus, reload } = useApi<GameSummary[]>("/api/games");

  usePolling(reload);

  if (loading) return <LoadingState />;
  if (errorStatus === 401) {
    return (
      <Alert variant="info" className="mt-4">
        <p>Najpierw podaj swój nick, żeby tworzyć gry i do nich dołączać.</p>
        <Link href="/" className="btn btn-primary">
          Podaj nick
        </Link>
      </Alert>
    );
  }

  return (
    <div className="py-4">
      <h1 className="mb-4">Gry</h1>
      <Row className="g-3 mb-4">
        <Col md={6}>
          <Card className="h-100">
            <Card.Body>
              <Card.Title as="h2" className="h5">
                Nowa gra
              </Card.Title>
              <NewGameForm />
            </Card.Body>
          </Card>
        </Col>
        <Col md={6}>
          <Card className="h-100">
            <Card.Body>
              <Card.Title as="h2" className="h5">
                Dołącz kodem
              </Card.Title>
              <JoinGameForm />
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h4 mb-0">Moje gry</h2>
        <Button variant="outline-secondary" size="sm" onClick={reload}>
          Odśwież
        </Button>
      </div>
      <ErrorAlert message={error} onRetry={reload} />
      {games && games.length === 0 && <p className="text-body-secondary">Nie masz jeszcze żadnych gier.</p>}
      <Row xs={1} md={2} lg={3} className="g-3">
        {games?.map((game) => (
          <Col key={game.id}>
            <GameCard game={game} />
          </Col>
        ))}
      </Row>
    </div>
  );
}
