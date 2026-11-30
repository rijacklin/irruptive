import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { Auth } from "@irruptive/api/auth";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export const authClient = createAuthClient({
  baseURL: apiBaseUrl,
  fetchOptions: {
    credentials: "include",
  },
  // Infers the `role` field (a UserRole union) from the server's auth config.
  plugins: [inferAdditionalFields<Auth>()],
});
