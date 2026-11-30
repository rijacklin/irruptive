import type request from "supertest";
import superjson, { type SuperJSONResult } from "superjson";

type HttpClient = Pick<ReturnType<typeof request>, "get" | "post">;

export interface TrpcErrorBody {
  message: string;
  code: number;
  data: {
    code: string;
    httpStatus: number;
    appCode: string;
    path?: string;
    validationIssues: { path: string; code: string; message: string }[] | null;
  };
}

export interface TrpcHttpResult<T = unknown> {
  status: number;
  data: T | undefined;
  error: TrpcErrorBody | undefined;
}

function parseResponse<T>(response: {
  status: number;
  body: {
    result?: { data: SuperJSONResult };
    error?: SuperJSONResult;
  };
}): TrpcHttpResult<T> {
  return {
    status: response.status,
    data:
      response.body.result === undefined
        ? undefined
        : superjson.deserialize<T>(response.body.result.data),
    error:
      response.body.error === undefined
        ? undefined
        : superjson.deserialize<TrpcErrorBody>(response.body.error),
  };
}

/**
 * Calls a tRPC query over HTTP using the superjson wire format.
 *
 * @param client - A supertest client or agent (agents keep auth cookies).
 * @param path - Procedure path, e.g. `workOrder.byId`.
 * @param input - Procedure input.
 */
export async function trpcQuery<T = unknown>(
  client: HttpClient,
  path: string,
  input?: unknown,
): Promise<TrpcHttpResult<T>> {
  const query =
    input === undefined
      ? ""
      : `?input=${encodeURIComponent(JSON.stringify(superjson.serialize(input)))}`;

  return parseResponse<T>(await client.get(`/api/trpc/${path}${query}`));
}

/**
 * Calls a tRPC mutation over HTTP using the superjson wire format.
 *
 * @param client - A supertest client or agent (agents keep auth cookies).
 * @param path - Procedure path, e.g. `workOrder.create`.
 * @param input - Procedure input.
 */
export async function trpcMutation<T = unknown>(
  client: HttpClient,
  path: string,
  input?: unknown,
): Promise<TrpcHttpResult<T>> {
  return parseResponse<T>(
    await client
      .post(`/api/trpc/${path}`)
      .set("Content-Type", "application/json")
      .send(JSON.stringify(superjson.serialize(input))),
  );
}
