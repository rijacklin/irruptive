import type {
  Comment,
  CreateCommentInput,
  WorkOrder,
  WorkOrderRepository,
} from "@irruptive/database";
import type { WorkOrderId } from "@irruptive/shared";
import {
  AuthorizationDeniedError,
  WorkOrderNotFoundError,
} from "../errors/application-error.js";
import {
  canAccessWorkOrder,
  type AuthorizationActor,
} from "../authorization/work-order-authorization.js";

export interface CommentStore {
  create(input: CreateCommentInput): Promise<Comment>;
  listByWorkOrderId(workOrderId: WorkOrderId): Promise<Comment[]>;
}

export class CommentService {
  constructor(
    private readonly comments: CommentStore,
    private readonly workOrders: Pick<WorkOrderRepository, "findById">,
  ) {}

  /**
   * Loads a work order by ID.
   *
   * @param workOrderId - ID of the work order to load.
   * @returns The matching work order.
   * @throws {@link WorkOrderNotFoundError} If the work order does not exist.
   */
  private async findWorkOrder(workOrderId: WorkOrderId): Promise<WorkOrder> {
    const workOrder = await this.workOrders.findById(workOrderId);
    if (!workOrder) {
      throw new WorkOrderNotFoundError(workOrderId);
    }

    return workOrder;
  }

  /**
   * Creates a comment on a work order that the actor may comment on.
   *
   * @param actor - The authenticated user creating the comment.
   * @param input - The work-order ID and comment body.
   * @returns The persisted comment.
   * @throws {@link WorkOrderNotFoundError} If the work order does not exist.
   * @throws {@link AuthorizationDeniedError} If the user is not authorized to comment on the work order.
   */
  async create(
    actor: AuthorizationActor,
    input: Omit<CreateCommentInput, "userId">,
  ): Promise<Comment> {
    const workOrder = await this.findWorkOrder(input.workOrderId);
    if (!canAccessWorkOrder(actor, workOrder, "comment")) {
      throw new AuthorizationDeniedError();
    }

    return this.comments.create({ ...input, userId: actor.id });
  }

  /**
   * Lists comments on a work order that the actor may view.
   *
   * @param actor - The authenticated user viewing the comments.
   * @param workOrderId - ID of associated work order.
   * @returns The work order's comments.
   * @throws {@link WorkOrderNotFoundError} If the work order does not exist.
   * @throws {@link AuthorizationDeniedError} If the user is not authorized to view the work order.
   */
  async list(
    actor: AuthorizationActor,
    workOrderId: WorkOrderId,
  ): Promise<Comment[]> {
    const workOrder = await this.findWorkOrder(workOrderId);
    if (!canAccessWorkOrder(actor, workOrder, "view")) {
      throw new AuthorizationDeniedError();
    }

    return this.comments.listByWorkOrderId(workOrderId);
  }
}
