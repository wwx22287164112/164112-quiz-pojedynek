"use client";
// /admin/pytania: question table with search, status and category filters and pagination.
// Deleted questions stay listed, greyed out with a red "Usunięte" badge (PLAN section 4).
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Col, Form, Row, Table } from "react-bootstrap";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import PaginationBar from "@/components/PaginationBar";
import { useApi } from "@/hooks/useApi";
import type { Json } from "@/lib/api/client";
import type { Paged } from "@/lib/api/responses";
import type { AdminQuestion } from "@/lib/questions/admin";
import type { QuestionStatus } from "@/lib/validation/question";

type QuestionRow = Json<AdminQuestion>;
type CategoryOption = { id: number; name: string };

export default function AdminQuestionsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<QuestionStatus>("all");
  const [categoryId, setCategoryId] = useState("");
  const [page, setPage] = useState(1);

  // wait until typing stops before searching, instead of one request per key
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const params = new URLSearchParams({ status, page: String(page) });
  if (search) params.set("search", search);
  if (categoryId) params.set("categoryId", categoryId);
  const questions = useApi<Paged<QuestionRow>>(`/api/admin/questions?${params}`);
  const categories = useApi<CategoryOption[]>("/api/admin/categories");

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 my-3">
        <h1 className="h3 mb-0">Pytania</h1>
        <Link href="/admin/pytania/nowe" className="btn btn-primary">
          Dodaj pytanie
        </Link>
      </div>

      <Row className="g-2 mb-3">
        <Col md={6}>
          <Form.Control
            type="search"
            placeholder="Szukaj w treści pytania"
            aria-label="Szukaj"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </Col>
        <Col xs={6} md={3}>
          <Form.Select
            aria-label="Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as QuestionStatus);
              setPage(1);
            }}
          >
            <option value="all">Wszystkie</option>
            <option value="active">Aktywne</option>
            <option value="deleted">Usunięte</option>
          </Form.Select>
        </Col>
        <Col xs={6} md={3}>
          <Form.Select
            aria-label="Kategoria"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Wszystkie kategorie</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Form.Select>
        </Col>
      </Row>

      {questions.loading ? (
        <LoadingState />
      ) : questions.error ? (
        <ErrorAlert message={questions.error} onRetry={questions.reload} />
      ) : questions.data && questions.data.items.length === 0 ? (
        <p className="text-body-secondary">Brak pytań spełniających kryteria.</p>
      ) : (
        questions.data && (
          <>
            <Table responsive hover className="align-middle">
              <thead>
                <tr>
                  <th>Pytanie</th>
                  <th className="d-none d-md-table-cell">Kategoria</th>
                  <th className="d-none d-sm-table-cell">Poprawna</th>
                  <th>Akcje</th>
                </tr>
              </thead>
              <tbody>
                {questions.data.items.map((q) => (
                  <tr key={q.id} className={q.deletedAt ? "table-secondary text-body-secondary" : undefined}>
                    <td>
                      {q.text}
                      {q.deletedAt && (
                        <Badge bg="danger" className="ms-2">
                          Usunięte
                        </Badge>
                      )}
                    </td>
                    <td className="d-none d-md-table-cell">{q.category.name}</td>
                    <td className="d-none d-sm-table-cell">{q.correctAnswer}</td>
                    <td>
                      <Link href={`/admin/pytania/${q.id}`} className="btn btn-sm btn-outline-primary">
                        Szczegóły
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <PaginationBar page={questions.data.page} totalPages={questions.data.totalPages} onPageChange={setPage} />
            <p className="text-body-secondary small text-center">Pytań: {questions.data.total}</p>
          </>
        )
      )}
    </>
  );
}
