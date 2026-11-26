"use client";
// "Nowa gra": choose a mode and a category (or "Mieszane"); categories with too few questions are disabled.
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Form } from "react-bootstrap";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import { useToast } from "@/components/ToastProvider";
import { useApi } from "@/hooks/useApi";
import { apiFetch, errorDetails, errorMessage } from "@/lib/api/client";
import { MODE_IDS, MODE_INFOS, questionsNeeded, type ModeId } from "@/lib/game-modes/info";
import type { CategoryForNewGame } from "@/lib/games/questions";
import type { GameView } from "@/lib/games/service";
import { createGameSchema, MIXED_CATEGORY_NAME } from "@/lib/validation/game";

const MIXED = "mixed"; // select value for "Mieszane" (categoryId = null)

/** "1 pytanie", "3 pytania", "12 pytań" */
function questionsLabel(n: number) {
  if (n === 1) return "1 pytanie";
  const lastDigit = n % 10;
  const lastTwo = n % 100;
  return lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14) ? `${n} pytania` : `${n} pytań`;
}

export default function NewGameForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const { data: categories, loading, error, reload } = useApi<CategoryForNewGame[]>("/api/categories");
  const [mode, setMode] = useState<ModeId>(MODE_IDS[0]);
  const [category, setCategory] = useState(MIXED);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <LoadingState />;
  if (error || !categories) return <ErrorAlert message={error} onRetry={reload} />;

  const needed = questionsNeeded(MODE_INFOS[mode]);
  const mixedCount = categories.reduce((sum, c) => sum + c.questionCount, 0);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = createGameSchema.safeParse({ mode, categoryId: category === MIXED ? null : Number(category) });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const game = await apiFetch<GameView>("/api/games", { method: "POST", body: parsed.data });
      showToast("Utworzono grę");
      router.push(`/gry/${game.id}`);
    } catch (e) {
      setFormError(errorDetails(e)?.categoryId ?? errorMessage(e));
      setBusy(false);
    }
  }

  function optionText(name: string, count: number) {
    const text = `${name} (${questionsLabel(count)})`;
    return count < needed ? `${text} — za mało pytań (min. ${needed})` : text;
  }

  return (
    <Form noValidate onSubmit={handleSubmit}>
      {MODE_IDS.length > 1 && (
        <Form.Group className="mb-3" controlId="mode">
          <Form.Label>Tryb gry</Form.Label>
          <Form.Select value={mode} onChange={(e) => setMode(e.target.value as ModeId)}>
            {MODE_IDS.map((id) => (
              <option key={id} value={id}>
                {MODE_INFOS[id].label}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
      )}
      <Form.Group className="mb-3" controlId="category">
        <Form.Label>Kategoria</Form.Label>
        <Form.Select value={category} onChange={(e) => setCategory(e.target.value)} isInvalid={formError !== null}>
          <option value={MIXED} disabled={mixedCount < needed}>
            {optionText(MIXED_CATEGORY_NAME, mixedCount)}
          </option>
          {categories.map((c) => (
            <option key={c.id} value={c.id} disabled={c.questionCount < needed}>
              {optionText(c.name, c.questionCount)}
            </option>
          ))}
        </Form.Select>
        <Form.Control.Feedback type="invalid">{formError}</Form.Control.Feedback>
      </Form.Group>
      <Button type="submit" disabled={busy}>
        {busy ? "Tworzenie..." : "Utwórz grę"}
      </Button>
    </Form>
  );
}
