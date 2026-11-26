"use client";
// /admin/kategorie: category list (deleted ones with a "Usunięta" badge) and the add/rename form.
import { useState } from "react";
import { Badge, Button, Col, Row, Table } from "react-bootstrap";
import CategoryForm from "@/components/CategoryForm";
import ConfirmModal from "@/components/ConfirmModal";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingState from "@/components/LoadingState";
import { useToast } from "@/components/ToastProvider";
import { useApi } from "@/hooks/useApi";
import { apiFetch, errorMessage, type Json } from "@/lib/api/client";
import type { AdminCategory } from "@/lib/categories/admin";

type CategoryRow = Json<AdminCategory>;

export default function AdminCategoriesPage() {
  const { data, loading, error, reload } = useApi<CategoryRow[]>("/api/admin/categories");
  const { showToast } = useToast();
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [toDelete, setToDelete] = useState<CategoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleSaved() {
    setEditing(null);
    showToast("Zapisano");
    await reload();
  }

  async function handleDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/admin/categories/${toDelete.id}`, { method: "DELETE" });
      showToast("Usunięto");
      if (editing?.id === toDelete.id) setEditing(null);
      await reload();
    } catch (e) {
      // e.g. 409 "Najpierw usuń lub przenieś pytania z tej kategorii"
      showToast(errorMessage(e, "Nie udało się usunąć"), "danger");
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  return (
    <>
      <h1 className="h3 my-3">Kategorie</h1>
      <Row className="g-4">
        <Col lg={4} className="order-lg-2">
          {/* key: a fresh form (and field value) whenever another category is picked */}
          <CategoryForm
            key={editing?.id ?? "new"}
            editing={editing}
            onSaved={handleSaved}
            onCancelEdit={() => setEditing(null)}
          />
        </Col>
        <Col lg={8}>
          {loading ? (
            <LoadingState />
          ) : error ? (
            <ErrorAlert message={error} onRetry={reload} />
          ) : (
            <Table responsive hover className="align-middle">
              <thead>
                <tr>
                  <th>Nazwa</th>
                  <th className="d-none d-sm-table-cell">Aktywne pytania</th>
                  <th>Akcje</th>
                </tr>
              </thead>
              <tbody>
                {data?.map((category) => (
                  <tr key={category.id}>
                    <td>
                      {category.name}
                      {category.deletedAt && (
                        <Badge bg="secondary" className="ms-2">
                          Usunięta
                        </Badge>
                      )}
                    </td>
                    <td className="d-none d-sm-table-cell">{category.questionsCount}</td>
                    <td>
                      {!category.deletedAt && (
                        <div className="d-flex flex-wrap gap-2">
                          <Button size="sm" variant="outline-primary" onClick={() => setEditing(category)}>
                            Zmień nazwę
                          </Button>
                          <Button size="sm" variant="outline-danger" onClick={() => setToDelete(category)}>
                            Usuń
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Col>
      </Row>
      <ConfirmModal
        show={toDelete !== null}
        title="Usuń kategorię"
        confirmLabel="Usuń"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      >
        Czy na pewno usunąć kategorię „{toDelete?.name}”? Zostanie oznaczona jako usunięta.
      </ConfirmModal>
    </>
  );
}
