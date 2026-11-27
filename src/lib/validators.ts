import { z } from "zod";

export const loginCredentialsSchema = z.object({
  username: z
    .string({ error: "Username is required." })
    .trim()
    .min(1, "Username is required.")
    .max(64, "Username must be 64 characters or fewer."),
  password: z
    .string({ error: "Password is required." })
    .min(1, "Password is required.")
    .max(256, "Password must be 256 characters or fewer."),
});

export type LoginCredentials = z.infer<typeof loginCredentialsSchema>;
