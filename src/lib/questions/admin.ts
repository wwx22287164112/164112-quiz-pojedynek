// Question queries shared by the admin question route handlers (PLAN sections 4, 7).
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import type { Paged } from "@/lib/api/responses";
import type { QuestionListQuery } from "@/lib/validation/question";

const withCategory = { category: { select: { id: true, name: true } } } as const;

/** One question as the admin API returns it (with the correct answer and its category). */
export type AdminQuestion = Prisma.QuestionGetPayload<{ include: typeof withCategory }>;

/** Paged list, newest first. Deleted questions stay listed unless filtered out. */
export async function listAdminQuestions(query: QuestionListQuery): Promise<Paged<AdminQuestion>> {
  const { search, status, categoryId, page, pageSize } = query;
  const where: Prisma.QuestionWhereInput = {
    ...(search ? { text: { contains: search } } : {}),
    ...(status === "active" ? { deletedAt: null } : status === "deleted" ? { deletedAt: { not: null } } : {}),
    ...(categoryId ? { categoryId } : {}),
  };
  const [total, items] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      include: withCategory,
      orderBy: { id: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) };
}

/** One question (also a deleted one), or null. */
export function findAdminQuestion(id: number): Promise<AdminQuestion | null> {
  return prisma.question.findUnique({ where: { id }, include: withCategory });
}

/** A question may only be put into an existing, not deleted category. */
export async function isActiveCategory(id: number): Promise<boolean> {
  const category = await prisma.category.findFirst({ where: { id, deletedAt: null } });
  return category !== null;
}

export const CATEGORY_NOT_AVAILABLE = "Wybrana kategoria nie istnieje lub została usunięta";
