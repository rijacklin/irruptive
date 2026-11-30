import { useQuery } from "@tanstack/react-query";
import type { UserRole } from "@irruptive/shared";
import { useTRPC } from "@/lib/trpc";

export function useUsers(role: UserRole, enabled = true) {
  const trpc = useTRPC();

  return useQuery(trpc.user.list.queryOptions({ role }, { enabled }));
}
