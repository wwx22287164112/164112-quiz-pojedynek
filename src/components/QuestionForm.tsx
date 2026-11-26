"use client";
// Add / edit form for a question. Validates with the same Zod schema as the API, shows messages
// at the fields and does not submit invalid data. The caller decides what saving means (POST or PUT)
// through `onSubmit`; API errors thrown from it (ApiRequestError with details) are shown at the fields.
import { useState, type FormEvent } from "react";
import { Button, Col, Form, Row } from "react-bootstrap";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import { useApi } from "@/hooks/useApi";
import { errorDetails, errorMessage } from "@/lib/api/client";
import { ANSWER_KEYS, questionSchema, type QuestionInput } from "@/lib/validation/question";

type Props = {
  /** values to start with (editing); omitted for a new question */
  initialValues?: QuestionInput;
  submitLabel: string;
  /** saves the validated data; throw ApiRequestError to show the API's messages */
  onSubmit: (data: QuestionInput) => Promise<void>;
  onCancel?: () => void;
};

type CategoryOption = { id: number; name: string; deletedAt: string | null };

// form fields are kept as strings; the schema checks them on submit
type Values = Record<keyof QuestionInput, string>;
type Errors = Partial<Record<keyof QuestionInput, string>>;

const ANSWER_FIELDS = ["answerA", "answerB", "answerC", "answerD"] as const;

function toValues(input?: QuestionInput): Values {
  return {
    text: input?.text ?? "",
    answerA: input?.answerA ?? "",
    answerB: input?.answerB ?? "",
    answerC: input?.answerC ?? "",
    answerD: input?.answerD ?? "",
    correctAnswer: input?.correctAnswer ?? "",
    categoryId: input ? String(input.categoryId) : "",
  };
}

export default function QuestionForm({ initialValues, submitLabel, onSubmit, onCancel }: Props) {
  const categories = useApi<CategoryOption[]>("/api/admin/categories");
  const [values, setValues] = useState<Values>(() => toValues(initialValues));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function setField(field: keyof Values, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = questionSchema.safeParse({
      ...values,
      categoryId: values.categoryId ? Number(values.categoryId) : undefined,
    });
    if (!parsed.success) {
      const fieldErrors: Errors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof QuestionInput;
        fieldErrors[field] ??= issue.message;
      }
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setFormError(null);
    setBusy(true);
    try {
      await onSubmit(parsed.data);
    } catch (e) {
      const details = errorDetails(e);
      if (details) setErrors(details);
      else setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (categories.loading) return <LoadingState />;
  if (categories.error) return <ErrorAlert message={categories.error} onRetry={categories.reload} />;
  // only active categories can take questions (a deleted one disappears from the select)
  const activeCategories = categories.data?.filter((c) => !c.deletedAt) ?? [];

  return (
    <Form noValidate onSubmit={handleSubmit}>
      <ErrorAlert message={formError} />
      <Form.Group className="mb-3" controlId="question-text">
        <Form.Label>Treść pytania</Form.Label>
        <Form.Control
          as="textarea"
          rows={2}
          value={values.text}
          onChange={(e) => setField("text", e.target.value)}
          isInvalid={!!errors.text}
          maxLength={500}
        />
        <Form.Control.Feedback type="invalid">{errors.text}</Form.Control.Feedback>
      </Form.Group>
      <Row className="g-3 mb-3">
        {ANSWER_FIELDS.map((field, i) => (
          <Col md={6} key={field}>
            <Form.Group controlId={`question-${field}`}>
              <Form.Label>Odpowiedź {ANSWER_KEYS[i]}</Form.Label>
              <Form.Control
                value={values[field]}
                onChange={(e) => setField(field, e.target.value)}
                isInvalid={!!errors[field]}
                maxLength={200}
              />
              <Form.Control.Feedback type="invalid">{errors[field]}</Form.Control.Feedback>
            </Form.Group>
          </Col>
        ))}
      </Row>
      <Row className="g-3 mb-4">
        <Col sm={6}>
          <Form.Group controlId="question-correct">
            <Form.Label>Poprawna odpowiedź</Form.Label>
            <Form.Select
              value={values.correctAnswer}
              onChange={(e) => setField("correctAnswer", e.target.value)}
              isInvalid={!!errors.correctAnswer}
            >
              <option value="">— wybierz —</option>
              {ANSWER_KEYS.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </Form.Select>
            <Form.Control.Feedback type="invalid">{errors.correctAnswer}</Form.Control.Feedback>
          </Form.Group>
        </Col>
        <Col sm={6}>
          <Form.Group controlId="question-category">
            <Form.Label>Kategoria</Form.Label>
            <Form.Select
              value={values.categoryId}
              onChange={(e) => setField("categoryId", e.target.value)}
              isInvalid={!!errors.categoryId}
            >
              <option value="">— wybierz —</option>
              {activeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Form.Select>
            <Form.Control.Feedback type="invalid">{errors.categoryId}</Form.Control.Feedback>
          </Form.Group>
        </Col>
      </Row>
      <div className="d-flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Zapisywanie..." : submitLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Anuluj
          </Button>
        )}
      </div>
    </Form>
  );
}
