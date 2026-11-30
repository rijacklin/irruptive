import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import { aiAnalysisRouter } from "./routers/ai-analysis.router.js";
import { commentRouter } from "./routers/comment.router.js";
import { userRouter } from "./routers/user.router.js";
import { workOrderActivityRouter } from "./routers/work-order-activity.router.js";
import { workOrderRouter } from "./routers/work-order.router.js";
import { createCallerFactory, router } from "./trpc.js";

export const appRouter = router({
  workOrder: workOrderRouter,
  comment: commentRouter,
  user: userRouter,
  workOrderActivity: workOrderActivityRouter,
  aiAnalysis: aiAnalysisRouter,
});

/** Type-only contract consumed by the web client. */
export type AppRouter = typeof appRouter;
export type RouterInputs = inferRouterInputs<AppRouter>;
export type RouterOutputs = inferRouterOutputs<AppRouter>;
export type { ApiErrorCode } from "./trpc.js";

export const createCaller = createCallerFactory(appRouter);
