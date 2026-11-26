"use client";
// Add / rename form for /admin/kategorie. One form for both: `editing` = null adds a new category.
// Validates with the same Zod schema as the API.
import { useState, type FormEvent } from "react";
import { Button, Card, Form } from "react-bootstrap";
import { apiFetch, errorDetails, errorMessage } from "@/lib/api/client";
import { categorySchema } from "@/lib/validation/category";

type Props = {
  /** category being renamed, or null to add a new one */
  editing: { id: number; name: string } | null;
  onSaved: () => void;
  onCancelEdit: () => void;
};

export default function CategoryForm({ editing, onSaved, onCancelEdit }: Props) {
  const [name, setName] = useState(editing?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = categorySchema.safeParse({ name });
    if (!parsed.success) {
      setNameError(parsed.error.issues[0].message);
      return;
    }
    setNameError(null);
    setBusy(true);
    try {
      if (editing) {
        await apiFetch(`/api/admin/categories/${editing.id}`, { method: "PUT", body: parsed.data });
      } else {
        await apiFetch("/api/admin/categories", { method: "POST", body: parsed.data });
        setName("");
      }
      onSaved();
    } catch (e) {
      // 400 has per-field details; 409 (name taken) only a message, shown at the field too
      setNameError(errorDetails(e)?.name ?? errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card body>
      <Card.Title as="h2" className="h5">
        {editing ? `Zmień nazwę: ${editing.name}` : "Nowa kategoria"}
      </Card.Title>
      <Form noValidate onSubmit={handleSubmit}>
        <Form.Group className="mb-3" controlId="category-name">
          <Form.Label>Nazwa kategorii</Form.Label>
          <Form.Control
            value={name}
            onChange={(e) => setName(e.target.value)}
            isInvalid={nameError !== null}
            maxLength={40}
          />
          <Form.Control.Feedback type="invalid">{nameError}</Form.Control.Feedback>
        </Form.Group>
        <div className="d-flex gap-2">
          <Button type="submit" disabled={busy}>
            {busy ? "Zapisywanie..." : editing ? "Zapisz" : "Dodaj"}
          </Button>
          {editing && (
            <Button variant="secondary" onClick={onCancelEdit} disabled={busy}>
              Anuluj
            </Button>
          )}
        </div>
      </Form>
    </Card>
  );
}
