import { z } from "zod";

/**
 * Treat empty-string .env values as unset for runtime validation.
 */
const optionalEnvironmentValue = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    schema.optional(),
  );

/**
 * Define the server environment schema with defaults, coercion, and runtime validation.
 */
const environmentSchema = z
  .object({
    API_HOST: z.string().default("0.0.0.0"),
    API_PORT: z.coerce.number().int().positive().max(65_535).default(3000),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url().default("http://localhost:3000"),
    WEB_ORIGIN: z.url().default("http://localhost:5173"),
    AI_PROVIDER: optionalEnvironmentValue(z.literal("openai")),
    AI_MODEL: optionalEnvironmentValue(z.string().trim().min(1)),
    AI_API_KEY: optionalEnvironmentValue(z.string().trim().min(1)),
    AI_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    NODE_ENV: z.string().default("development"),
  })
  .superRefine((environment, context) => {
    if (environment.AI_PROVIDER !== "openai") {
      return;
    }

    for (const field of ["AI_MODEL", "AI_API_KEY"] as const) {
      if (environment[field] === undefined) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: `${field} is required when AI_PROVIDER=openai`,
        });
      }
    }
  });
export type Environment = z.infer<typeof environmentSchema>;

export interface AIConfiguration {
  provider: "openai";
  apiKey: string;
  model: string;
  timeoutMs: number;
}

/**
 * Derives the AI provider configuration, or null when AI is disabled.
 *
 * @param environment - A validated environment.
 * @returns The provider settings with required values narrowed to strings.
 */
export function getAIConfiguration(
  environment: Environment,
): AIConfiguration | null {
  if (environment.AI_PROVIDER !== "openai") {
    return null;
  }

  const { AI_API_KEY: apiKey, AI_MODEL: model } = environment;

  // Unreachable after loadEnvironment, whose schema requires both values.
  if (apiKey === undefined || model === undefined) {
    throw new Error("AI_API_KEY and AI_MODEL are required for AI_PROVIDER");
  }

  return {
    provider: "openai",
    apiKey,
    model,
    timeoutMs: environment.AI_TIMEOUT_MS,
  };
}

/**
 * Custom runtime error type thrown by loadEnvironment when environment validation fails.
 */
export class EnvironmentConfigurationError extends Error {
  constructor(public readonly issues: z.core.$ZodIssue[]) {
    super("Invalid environment configuration");
    this.name = "EnvironmentConfigurationError";
  }
}

/**
 * Parse and validate the process environment.
 */
export function loadEnvironment(
  source: NodeJS.ProcessEnv = process.env,
): Environment {
  const result = environmentSchema.safeParse(source);

  if (!result.success) {
    throw new EnvironmentConfigurationError(result.error.issues);
  }

  return result.data;
}
