// Zod schema for the player nick (PLAN section 3), shared by the API and the form on "/".
import { z } from "zod";

export const playerSchema = z.object({
  nick: z
    .string({ error: "Podaj nick" })
    .trim()
    .min(3, "Nick musi mieć co najmniej 3 znaki")
    .max(20, "Nick może mieć najwyżej 20 znaków")
    .regex(/^[\p{L}\p{N}_]+$/u, "Nick może zawierać tylko litery, cyfry i _"),
});

export type PlayerInput = z.infer<typeof playerSchema>;
