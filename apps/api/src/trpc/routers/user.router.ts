import { listUsersSchema } from "../../schemas/user.schemas.js";
import { serializeUser } from "../../serializers/user.serializer.js";
import { authedProcedure, router } from "../trpc.js";
import { withoutUndefined } from "../without-undefined.js";

export const userRouter = router({
  list: authedProcedure.input(listUsersSchema).query(async ({ ctx, input }) => {
    const users = await ctx.services.users.list(
      ctx.actor,
      withoutUndefined(input),
    );

    return users.map(serializeUser);
  }),
});
