"use client";
// "Dołącz kodem": the second player types the code of a waiting game.
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Form } from "react-bootstrap";
import { apiFetch, errorDetails, errorMessage } from "@/lib/api/client";
import type { GameView } from "@/lib/games/service";
import { joinGameSchema } from "@/lib/validation/game";

export default function JoinGameForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = joinGameSchema.safeParse({ code });
    if (!parsed.success) {
      setCodeError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    setCodeError(null);
    try {
      const game = await apiFetch<GameView>("/api/games/join", { method: "POST", body: parsed.data });
      router.push(`/gry/${game.id}`);
    } catch (e) {
      // 404 unknown code, 409 own / full / started game: show the message under the field
      setCodeError(errorDetails(e)?.code ?? errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Form noValidate onSubmit={handleSubmit}>
      <Form.Group className="mb-3" controlId="join-code">
        <Form.Label>Kod gry</Form.Label>
        <Form.Control
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          isInvalid={codeError !== null}
          maxLength={6}
          autoComplete="off"
          className="font-monospace text-uppercase"
        />
        <Form.Control.Feedback type="invalid">{codeError}</Form.Control.Feedback>
      </Form.Group>
      <Button type="submit" variant="success" disabled={busy}>
        {busy ? "Dołączanie..." : "Dołącz"}
      </Button>
    </Form>
  );
}
