"use client";
// /admin/pytania/nowe: add a question, then go back to the list with a "Zapisano" toast.
import { useRouter } from "next/navigation";
import { Card } from "react-bootstrap";
import QuestionForm from "@/components/QuestionForm";
import { useToast } from "@/components/ToastProvider";
import { apiFetch } from "@/lib/api/client";
import type { QuestionInput } from "@/lib/validation/question";

export default function NewQuestionPage() {
  const router = useRouter();
  const { showToast } = useToast();

  async function create(data: QuestionInput) {
    await apiFetch("/api/admin/questions", { method: "POST", body: data });
    showToast("Zapisano");
    router.push("/admin/pytania");
  }

  return (
    <>
      <h1 className="h3 my-3">Nowe pytanie</h1>
      <Card body>
        <QuestionForm submitLabel="Dodaj pytanie" onSubmit={create} onCancel={() => router.push("/admin/pytania")} />
      </Card>
    </>
  );
}
