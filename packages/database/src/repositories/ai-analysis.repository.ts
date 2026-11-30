import type { Selectable } from "kysely";
import type { WorkOrderId, WorkOrderPriority } from "@irruptive/shared";
import type { Database } from "../database.js";
import type { AiAnalyses } from "../generated/database.js";

export type AIAnalysis = Selectable<AiAnalyses>;

export interface CreateAIAnalysisInput {
  workOrderId: WorkOrderId;
  provider: string;
  model: string;
  promptVersion: string;
  summary: string;
  suggestedPriority: WorkOrderPriority | null;
  suggestedCategory: string | null;
  suggestedActions: string[];
}

const analysisColumns = [
  "id",
  "workOrderId",
  "provider",
  "model",
  "promptVersion",
  "summary",
  "suggestedPriority",
  "suggestedCategory",
  "suggestedActions",
  "createdAt",
] as const;

export class AIAnalysisRepository {
  constructor(private readonly db: Database) {}

  /**
   * Creates an AI analysis record in the database.
   *
   * @param input - The data required to create an AI analysis.
   * @returns The persisted AI analysis.
   */
  async create(input: CreateAIAnalysisInput): Promise<AIAnalysis> {
    return this.db
      .insertInto("aiAnalyses")
      .values({
        ...input,
        // pg would send a JS array as a Postgres array; jsonb needs JSON text.
        suggestedActions: JSON.stringify(input.suggestedActions),
      })
      .returning(analysisColumns)
      .executeTakeFirstOrThrow();
  }

  /**
   * Finds the latest AI analysis associated with a given work order.
   *
   * @param workOrderId - The work order whose latest analysis to retrieve.
   * @returns The latest analysis, or null when none exists.
   */
  async findLatestByWorkOrderId(
    workOrderId: WorkOrderId,
  ): Promise<AIAnalysis | null> {
    const analysis = await this.db
      .selectFrom("aiAnalyses")
      .select(analysisColumns)
      .where("workOrderId", "=", workOrderId)
      .orderBy("createdAt", "desc")
      .orderBy("id", "desc")
      .limit(1)
      .executeTakeFirst();

    return analysis ?? null;
  }
}
