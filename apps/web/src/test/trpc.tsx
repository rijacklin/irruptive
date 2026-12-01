import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  TRPCClientError,
  createTRPCClient,
  routerType,
  type TRPCLink,
} from "@trpc/client";
import { observable } from "@trpc/server/observable";
import type { AppRouter } from "@irruptive/api/trpc";
import { TRPCProvider, type ApiErrorCode } from "@/lib/trpc";

/** Resolves a procedure call; receives the procedure input. */
export type ProcedureHandler = (input: unknown) => unknown;

/** Handlers keyed by procedure path, e.g. `workOrder.byId`. */
export type ProcedureHandlers = Partial<Record<string, ProcedureHandler>>;

function toClientError(cause: unknown) {
  return TRPCClientError.from<AppRouter>(
    cause instanceof Error ? cause : new Error(String(cause)),
  );
}

/** Terminating link that answers operations from in-memory handlers. */
function handlerLink(handlers: ProcedureHandlers): TRPCLink<AppRouter> {
  return () =>
    ({ op }) =>
      observable((observer) => {
        const handler = handlers[op.path];

        if (handler === undefined) {
          observer.error(
            toClientError(new Error(`No test handler for ${op.path}`)),
          );
          return;
        }

        Promise.resolve()
          .then(() => handler(op.input))
          .then(
            (data) => {
              observer.next({ result: { type: "data", data } });
              observer.complete();
            },
            (cause: unknown) => {
              observer.error(toClientError(cause));
            },
          );
      });
}

/**
 * Builds the error a procedure call rejects with when the server returns a
 * formatted application error.
 */
export function trpcServerError(
  message: string,
  httpStatus: number,
  appCode: ApiErrorCode | null,
) {
  return TRPCClientError.from<AppRouter>({
    error: {
      message,
      code: -32600,
      data: {
        code: "BAD_REQUEST",
        httpStatus,
        appCode,
        validationIssues: null,
      },
    },
  });
}

/**
 * Creates React Query and tRPC providers backed by procedure handlers.
 *
 * @param handlers - Responses for the procedures the component calls.
 */
export function createTrpcTestProviders(handlers: ProcedureHandlers) {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
      queries: { retry: false },
    },
  });
  const trpcClient = createTRPCClient({
    router: routerType<AppRouter>(),
    links: [handlerLink(handlers)],
  });

  function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
          {children}
        </TRPCProvider>
      </QueryClientProvider>
    );
  }

  return { queryClient, trpcClient, Providers };
}
