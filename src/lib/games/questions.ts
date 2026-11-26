// The question pool games draw from: active questions in active categories (PLAN sections 4, 6).
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

/** categoryId = null means "Mieszane": all active categories. */
export function questionPoolWhere(categoryId: number | null): Prisma.QuestionWhereInput {
  return {
    deletedAt: null,
    category: { deletedAt: null },
    ...(categoryId !== null ? { categoryId } : {}),
  };
}

export type CategoryForNewGame = { id: number; name: string; questionCount: number };

/** Active categories with the number of their active questions, for the "Nowa gra" form. */
export async function listCategoriesForNewGame(): Promise<CategoryForNewGame[]> {
  const categories = await prisma.category.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" },
    include: { _count: { select: { questions: { where: { deletedAt: null } } } } },
  });
  return categories.map((c) => ({ id: c.id, name: c.name, questionCount: c._count.questions }));
}
