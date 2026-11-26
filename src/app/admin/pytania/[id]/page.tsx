"use client";
// /admin/pytania/[id]: question details with edit and delete. A deleted question is read-only
// (no Edytuj / Usuń buttons), PLAN section 4 "Soft delete".
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card } from "react-bootstrap";
import ConfirmModal from "@/components/ConfirmModal";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import QuestionForm from "@/components/QuestionForm";
import { useToast } from "@/components/ToastProvider";
import { useApi } from "@/hooks/useApi";
import { apiFetch, errorMessage, type Json } from "@/lib/api/client";
import { ANSWER_KEYS, type QuestionInput } from "@/lib/validation/question";
// type-only import: nothing server-side reaches the browser bundle
import type { AdminQuestion } from "@/lib/questions/admin";

type QuestionDto = Json<AdminQuestion>;

function toInput(q: QuestionDto): QuestionInput {
  const { text, answerA, answerB, answerC, answerD, correctAnswer, categoryId } = q;
  return { text, answerA, answerB, answerC, answerD, correctAnswer: correctAnswer as QuestionInput["correctAnswer"], categoryId };
}

function answerText(q: QuestionDto, key: string): string {
  return q[`answer${key}` as "answerA"];
}

export default function QuestionDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const url = `/api/admin/questions/${id}`;
  const { data: question, loading, error, errorStatus, reload } = useApi<QuestionDto>(url);
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function save(data: QuestionInput) {
    await apiFetch(url, { method: "PUT", body: data });
    showToast("Zapisano");
    setEditing(false);
    await reload();
  }

  async function remove() {
    setDeleting(true);
    try {
      await apiFetch(url, { method: "DELETE" });
      showToast("Usunięto");
    } catch (e) {
      showToast(errorMessage(e), "danger");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
      await reload();
    }
  }

  const backLink = (
    <Link href="/admin/pytania" className="btn btn-link px-0">
      Wróć do listy
    </Link>
  );

  if (loading) return <LoadingState />;
  if (error || !question) {
    return (
      <>
        <div className="my-3">
          <ErrorAlert message={error ?? "Nie znaleziono pytania"} onRetry={errorStatus === 404 ? undefined : reload} />
        </div>
        {backLink}
      </>
    );
  }

  const deleted = question.deletedAt !== null;

  return (
    <>
      {backLink}
      <h1 className="h3 mb-3">
        Pytanie #{question.id}
        {deleted && (
          <Badge bg="danger" className="ms-2 fs-6 align-middle">
            Usunięte
          </Badge>
        )}
      </h1>

      {editing ? (
        <Card body>
          <QuestionForm
            key={question.updatedAt}
            initialValues={toInput(question)}
            submitLabel="Zapisz"
            onSubmit={save}
            onCancel={() => setEditing(false)}
          />
        </Card>
      ) : (
        <Card body className={deleted ? "bg-body-secondary" : undefined}>
          <p className="fs-5">{question.text}</p>
          <ul className="list-unstyled">
            {ANSWER_KEYS.map((key) => (
              <li
                key={key}
                className={key === question.correctAnswer ? "fw-bold text-success" : undefined}
                data-testid={key === question.correctAnswer ? "correct-answer" : undefined}
              >
                {key}: {answerText(question, key)}
              </li>
            ))}
          </ul>
          <dl className="row mb-0 small">
            <dt className="col-sm-3">Kategoria</dt>
            <dd className="col-sm-9">{question.category.name}</dd>
            <dt className="col-sm-3">Ostatnia zmiana</dt>
            <dd className="col-sm-9">{new Date(question.updatedAt).toLocaleString("pl-PL")}</dd>
            {deleted && (
              <>
                <dt className="col-sm-3">Data usunięcia</dt>
                <dd className="col-sm-9">{new Date(question.deletedAt!).toLocaleString("pl-PL")}</dd>
              </>
            )}
          </dl>
          {!deleted && (
            <div className="d-flex gap-2 mt-3">
              <Button onClick={() => setEditing(true)}>Edytuj</Button>
              <Button variant="outline-danger" onClick={() => setConfirmDelete(true)}>
                Usuń
              </Button>
            </div>
          )}
        </Card>
      )}

      <ConfirmModal
        show={confirmDelete}
        title="Usuń pytanie"
        confirmLabel="Usuń"
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      >
        Usunięte pytanie nie będzie losowane do nowych gier i nie da się go już edytować. Rozegrane gry
        nadal je pokażą.
      </ConfirmModal>
    </>
  );
}
