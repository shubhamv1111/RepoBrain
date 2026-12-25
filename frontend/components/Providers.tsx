"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/lib/api";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            // A sleeping server can take a minute to wake up. Crashes get two more tries, refusals none.
            retry: (count, error) => {
              const status = error instanceof ApiError ? error.status : 500;
              return status === 0 ? count < 40 : status >= 500 && count < 2;
            },
            retryDelay: 2000,
          },
        },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
