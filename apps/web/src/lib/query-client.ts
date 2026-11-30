import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { getHttpStatus } from "./trpc";

/**
 * Retries transient failures at most twice; client errors (4xx) are final.
 */
export function retryQuery(failureCount: number, error: unknown): boolean {
  const status = getHttpStatus(error);

  if (status !== null && status >= 400 && status < 500) {
    return false;
  }

  return failureCount < 2;
}

/**
 * Creates the app's query client with shared defaults.
 *
 * @param options.onUnauthenticated - Called when any request reports an
 * expired or missing session.
 */
export function createQueryClient(
  options: { onUnauthenticated?: () => void } = {},
) {
  const handleError = (error: unknown) => {
    if (getHttpStatus(error) === 401) {
      options.onUnauthenticated?.();
    }
  };

  return new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: {
      queries: { retry: retryQuery, staleTime: 30_000 },
      mutations: { retry: false },
    },
  });
}
