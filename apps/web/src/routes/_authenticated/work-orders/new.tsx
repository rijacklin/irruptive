import { createFileRoute } from "@tanstack/react-router";
import { CreateWorkOrderPage } from "@/pages/create-work-order-page";

export const Route = createFileRoute("/_authenticated/work-orders/new")({
  component: CreateWorkOrderPage,
});
