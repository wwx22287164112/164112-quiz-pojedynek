// GET /api/admin/questions/:id: details (also of a deleted question, with deletedAt).
// PUT /api/admin/questions/:id: edit, 409 for a deleted question (it is read-only).
// DELETE /api/admin/questions/:id: soft delete, 204; deleting again is also 204 (PLAN section 4).
import { prisma } from "@/lib/db";
import { conflict, jsonError, noContent, notFound, ok, readJson, unauthorized, validationError } from "@/lib/api/responses";
import { isAdmin } from "@/lib/auth/current";
import { NO_ADMIN_SESSION } from "@/lib/auth/session";
import { CATEGORY_NOT_AVAILABLE, findAdminQuestion, isActiveCategory } from "@/lib/questions/admin";
import { parseIdParam } from "@/lib/validation/id";
import { questionSchema } from "@/lib/validation/question";

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = "Nie znaleziono pytania";

async function loadQuestion({ params }: Context) {
  const id = await parseIdParam(params);
  return id ? findAdminQuestion(id) : null;
}

export async function GET(_request: Request, context: Context) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const question = await loadQuestion(context);
  if (!question) return notFound(NOT_FOUND);
  return ok(question);
}

export async function PUT(request: Request, context: Context) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const question = await loadQuestion(context);
  if (!question) return notFound(NOT_FOUND);
  if (question.deletedAt) return conflict("Nie można edytować usuniętego pytania");

  const parsed = questionSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  if (!(await isActiveCategory(parsed.data.categoryId))) {
    return jsonError(400, "Niepoprawne dane", { categoryId: CATEGORY_NOT_AVAILABLE });
  }

  await prisma.question.update({ where: { id: question.id }, data: parsed.data });
  return ok(await findAdminQuestion(question.id));
}

export async function DELETE(_request: Request, context: Context) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const question = await loadQuestion(context);
  if (!question) return notFound(NOT_FOUND);
  // deleting twice is fine (idempotent): the first deletion date is kept
  if (!question.deletedAt) {
    await prisma.question.update({ where: { id: question.id }, data: { deletedAt: new Date() } });
  }
  return noContent();
}
