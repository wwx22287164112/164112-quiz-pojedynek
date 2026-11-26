// Zod schema for a category name (PLAN section 7), shared by the API and CategoryForm.
import { z } from "zod";

export const categorySchema = z.object({
  name: z
    .string({ error: "Podaj nazwę kategorii" })
    .trim()
    .min(2, "Nazwa musi mieć co najmniej 2 znaki")
    .max(40, "Nazwa może mieć najwyżej 40 znaków"),
});

export type CategoryInput = z.infer<typeof categorySchema>;
