import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "@/components/theme-provider";
import { TRPCProvider, createTrpcClient } from "@/lib/trpc";
import { App } from "./App";
import "./styles.css";

const queryClient = new QueryClient();
const trpcClient = createTrpcClient();

const rootElement = document.getElementById("root");

if (rootElement === null) {
  throw new Error("Missing application mount point in DOM");
}

createRoot(rootElement).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </TRPCProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
