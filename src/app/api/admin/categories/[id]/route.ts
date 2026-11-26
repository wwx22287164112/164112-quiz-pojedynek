// GET /api/admin/categories/:id: details (also of a deleted category).
// PUT /api/admin/categories/:id: rename { name }, 409 when the name is taken or the category is deleted.
// DELETE /api/admin/categories/:id: soft delete, 204; 409 while it has active questions (PLAN section 4).
import { prisma } from "@/lib/db";
import { conflict, noContent, notFound, ok, readJson, unauthorized, validationError } from "@/lib/api/responses";
import { isAdmin } from "@/lib/auth/current";
import { NO_ADMIN_SESSION } from "@/lib/auth/session";
import { findAdminCategory, HAS_ACTIVE_QUESTIONS, NAME_TAKEN, saveCategoryName } from "@/lib/categories/admin";
import { categorySchema } from "@/lib/validation/category";
import { parseIdParam } from "@/lib/validation/id";

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = "Nie znaleziono kategorii";

export async function GET(_request: Request, { params }: Context) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const id = await parseIdParam(params);
  const category = id && (await findAdminCategory(id));
  if (!category) return notFound(NOT_FOUND);
  return ok(category);
}

export async function PUT(request: Request, { params }: Context) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const id = await parseIdParam(params);
  const category = id && (await findAdminCategory(id));
  if (!category) return notFound(NOT_FOUND);
  if (category.deletedAt) return conflict("Nie można zmienić nazwy usuniętej kategorii");

  const parsed = categorySchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  const renamed = await saveCategoryName(parsed.data.name, category.id);
  return renamed ? ok(renamed) : conflict(NAME_TAKEN);
}

export async function DELETE(_request: Request, { params }: Context) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const id = await parseIdParam(params);
  const category = id && (await findAdminCategory(id));
  if (!category) return notFound(NOT_FOUND);
  // deleting twice is fine (idempotent), like questions
  if (category.deletedAt) return noContent();
  if (category.questionsCount > 0) return conflict(HAS_ACTIVE_QUESTIONS);

  await prisma.category.update({ where: { id: category.id }, data: { deletedAt: new Date() } });
  return noContent();
}
