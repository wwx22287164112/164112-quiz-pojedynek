// Category queries shared by the admin category route handlers (PLAN sections 4, 7).
import { isUniqueViolation, prisma } from "@/lib/db";

/** One category as the admin API returns it. */
export type AdminCategory = {
  id: number;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  /** number of active (not deleted) questions */
  questionsCount: number;
};

// count only active questions: those decide whether the category may be deleted
const withQuestionsCount = {
  _count: { select: { questions: { where: { deletedAt: null } } } },
} as const;

function toAdminCategory(category: {
  id: number;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  _count: { questions: number };
}): AdminCategory {
  const { _count, ...rest } = category;
  return { ...rest, questionsCount: _count.questions };
}

/** All categories, deleted ones included, ordered by name. */
export async function listAdminCategories(): Promise<AdminCategory[]> {
  const categories = await prisma.category.findMany({
    include: withQuestionsCount,
    orderBy: { name: "asc" },
  });
  return categories.map(toAdminCategory);
}

/** One category (also a deleted one), or null. */
export async function findAdminCategory(id: number): Promise<AdminCategory | null> {
  const category = await prisma.category.findUnique({ where: { id }, include: withQuestionsCount });
  return category && toAdminCategory(category);
}

/**
 * Adds a category (without `id`) or renames one. Returns null when another category (deleted ones
 * too) already has the name: the name column is @unique, so the database decides, also when two
 * requests arrive at the same moment.
 */
export async function saveCategoryName(name: string, id?: number): Promise<AdminCategory | null> {
  try {
    const category = id
      ? await prisma.category.update({ where: { id }, data: { name } })
      : await prisma.category.create({ data: { name } });
    return findAdminCategory(category.id);
  } catch (e) {
    if (isUniqueViolation(e)) return null;
    throw e;
  }
}

export const NAME_TAKEN = "Kategoria o tej nazwie już istnieje";
export const HAS_ACTIVE_QUESTIONS = "Najpierw usuń lub przenieś pytania z tej kategorii";
