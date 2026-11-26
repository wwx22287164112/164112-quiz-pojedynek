// GET /api/admin/questions: paged list ?search=&status=active|deleted|all&categoryId=&page=&pageSize=
// POST /api/admin/questions: add a question, 201; 400 with details for invalid data.
import { prisma } from "@/lib/db";
import { created, jsonError, ok, readJson, unauthorized, validationError } from "@/lib/api/responses";
import { isAdmin } from "@/lib/auth/current";
import { NO_ADMIN_SESSION } from "@/lib/auth/session";
import {
  CATEGORY_NOT_AVAILABLE,
  findAdminQuestion,
  isActiveCategory,
  listAdminQuestions,
} from "@/lib/questions/admin";
import { questionListQuerySchema, questionSchema } from "@/lib/validation/question";

export async function GET(request: Request) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = questionListQuerySchema.safeParse(params);
  if (!parsed.success) return validationError(parsed.error, "Niepoprawne parametry listy");
  return ok(await listAdminQuestions(parsed.data));
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return unauthorized(NO_ADMIN_SESSION);

  const parsed = questionSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  if (!(await isActiveCategory(parsed.data.categoryId))) {
    return jsonError(400, "Niepoprawne dane", { categoryId: CATEGORY_NOT_AVAILABLE });
  }

  const question = await prisma.question.create({ data: parsed.data });
  return created(await findAdminQuestion(question.id));
}
