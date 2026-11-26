"use client";
// Password form for /admin/logowanie. Validates with the same Zod schema as the API.
import { useState, type FormEvent } from "react";
import { Alert, Button, Card, Form } from "react-bootstrap";
import { apiFetch, errorMessage } from "@/lib/api/client";
import { adminLoginSchema } from "@/lib/validation/admin";

export default function AdminLoginForm({ next }: { next: string }) {
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = adminLoginSchema.safeParse({ password });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0].message);
      return;
    }
    setFieldError(null);
    setBusy(true);
    try {
      await apiFetch("/api/admin/login", { method: "POST", body: parsed.data });
      // full page load instead of router.push: drops router-cached redirects made before login
      // (e.g. a prefetched /admin/pytania) and re-renders the navbar with the logout button
      window.location.assign(next);
    } catch (err) {
      setError(errorMessage(err, "Nie udało się zalogować"));
      setBusy(false);
    }
  }

  return (
    <Card body>
      {error && <Alert variant="danger">{error}</Alert>}
      <Form noValidate onSubmit={handleSubmit}>
        <Form.Group className="mb-3" controlId="admin-password">
          <Form.Label>Hasło</Form.Label>
          <Form.Control
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            isInvalid={!!fieldError}
            autoFocus
          />
          <Form.Control.Feedback type="invalid">{fieldError}</Form.Control.Feedback>
        </Form.Group>
        <Button type="submit" disabled={busy} className="w-100">
          {busy ? "Logowanie..." : "Zaloguj"}
        </Button>
      </Form>
    </Card>
  );
}
