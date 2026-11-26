"use client";
// Nick form on the home page. Validates with the same Zod schema as POST /api/players.
import { useState, type FormEvent } from "react";
import { Button, Form } from "react-bootstrap";
import { apiFetch, errorDetails, errorMessage } from "@/lib/api/client";
import { playerSchema } from "@/lib/validation/player";

type Props = { onCreated: () => void };

export default function NickForm({ onCreated }: Props) {
  const [nick, setNick] = useState("");
  const [nickError, setNickError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = playerSchema.safeParse({ nick });
    if (!parsed.success) {
      setNickError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    setNickError(null);
    try {
      await apiFetch("/api/players", { method: "POST", body: parsed.data });
      onCreated();
    } catch (e) {
      // 400 carries per-field details, 409 (nick taken) and others only a message
      setNickError(errorDetails(e)?.nick ?? errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Form noValidate onSubmit={handleSubmit} style={{ maxWidth: 400 }}>
      <Form.Group className="mb-3" controlId="nick">
        <Form.Label>Nick</Form.Label>
        <Form.Control
          value={nick}
          onChange={(e) => setNick(e.target.value)}
          isInvalid={nickError !== null}
          autoComplete="nickname"
          maxLength={20}
        />
        <Form.Text muted>3–20 znaków: litery, cyfry i _</Form.Text>
        <Form.Control.Feedback type="invalid">{nickError}</Form.Control.Feedback>
      </Form.Group>
      <Button type="submit" disabled={busy}>
        {busy ? "Zapisywanie..." : "Zaczynamy"}
      </Button>
    </Form>
  );
}
