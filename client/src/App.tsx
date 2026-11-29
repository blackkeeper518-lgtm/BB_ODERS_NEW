import { Toaster } from "@/components/ui/sonner.tsx";
import { TooltipProvider } from "@/components/ui/tooltip.tsx";
import NotFound from "@/pages/NotFound";
import { Redirect, Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import { ThemeProvider } from "./contexts/ThemeContext";
import { GlobalThemeRuntime } from "./contexts/GlobalThemeRuntime";
import OrderControl from "./pages/OrderControl";
import SecretGallery from "./pages/SecretGallery";

function Shell({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}

function Router() {
  return (
    <Switch>
      <Route path="/orders">
        <Shell><OrderControl /></Shell>
      </Route>
      <Route path="/secret-gallery">
        <SecretGallery />
      </Route>
      <Route path="/">
        <Redirect to="/orders" />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <GlobalThemeRuntime><Router /></GlobalThemeRuntime>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
