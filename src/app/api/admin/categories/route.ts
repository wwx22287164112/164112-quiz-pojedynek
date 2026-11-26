// GET /api/admin/categories: all categories (deleted too) with active question counts.
// POST /api/admin/categories: add a category { name }, 201 or 409 when the name is taken.
import { conflict, created, ok, readJson, unauthorized, validationError } from "@/lib/api/responses";
import { isAdmin } from "@/lib/auth/current";
import { NO_ADMIN_SESSION } from "@/lib/auth/session";
import { listAdminCategories, NAME_TAKEN, saveCategoryName } from "@/lib/categories/admin";
import { categorySchema } from "@/lib/validation/category";

export async function GET() {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);
  return ok(await listAdminCategories());
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const parsed = categorySchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  const category = await saveCategoryName(parsed.data.name);
  return category ? created(category) : conflict(NAME_TAKEN);
}
