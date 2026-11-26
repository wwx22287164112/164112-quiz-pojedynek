// Admin login form/API schema (shared by the login page and POST /api/admin/login).
import { z } from "zod";

export const adminLoginSchema = z.object({
  password: z.string("Podaj hasło").min(1, "Podaj hasło"),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
