import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import "./index.css";
import { AuthProvider } from "./lib/auth.tsx";
import { ThemeProvider } from "./lib/theme.tsx";
import { analytics } from "./sdk/analytics";
import { AnalyticsConsent, startProductionAnalytics } from "./sdk/AnalyticsConsent";

// PulseTrack Connect SDK: local test and opt-in production analytics.
if (import.meta.env.DEV && ["localhost", "127.0.0.1"].includes(location.hostname)) {
  analytics.init("b442a6c3-d1a3-4162-8b03-4202448d5560", { apiUrl: "/pulsetrack-api/v1" });
  analytics.track("page_view");
}

startProductionAnalytics();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <App />
            <AnalyticsConsent />
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
