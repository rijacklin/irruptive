import { listUsersSchema } from "../../schemas/user.schemas.js";
import { authedProcedure, router } from "../trpc.js";

export const userRouter = router({
  list: authedProcedure
    .input(listUsersSchema)
    .query(({ ctx, input }) => ctx.services.users.list(ctx.actor, input)),
});
