/**
 * App — routes for all RoyalSTR listing pages
 * Routes:
 *   /                              → Home (555 West 7th Avenue Vancouver Penthouse)
 *   /owner-report                  → Orbitt FIFA STR Report (password gated)
 *   /calgary-currie                → RoyalSTR Calgary Currie listing
 *   /calgary-currie/neighbourhood  → Editorial neighbourhood guide (SEO)
 *   /currie-guest-guide            → Private shared-code guide for Currie guests
 *   *                              → NotFound
 */
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect } from "react";
import NotFound from "@/pages/NotFound";
import OwnerReport from "@/pages/OwnerReport";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import ArbourLake from "./pages/ArbourLake";
import ArbourInvestmentOverview from "./pages/ArbourInvestmentOverview";
import Home from "./pages/Home";
import CalgaryCurrie from "./pages/CalgaryCurrie";
import CalgaryNeighbourhood from "./pages/CalgaryNeighbourhood";
import Copperfield from "./pages/Copperfield";
import CopperfieldGuestGuide from "./pages/CopperfieldGuestGuide";
import CopperfieldOwnerEditor from "./pages/CopperfieldOwnerEditor";
import CurrieGuestGuide from "./pages/CurrieGuestGuide";
import SampleGuestGuide from "./pages/SampleGuestGuide";
import SetonSocial from "./pages/SetonSocial";
import SetonInvestmentOverview from "./pages/SetonInvestmentOverview";
function Router() {
  return (
    <Switch>
      <Route path="/" component={ArbourLake} />
      <Route path="/arbour-lake" component={ArbourLake} />
      <Route path="/investment-overview" component={ArbourInvestmentOverview} />
      <Route path="/vancouver-penthouse" component={Home} />
      <Route path="/owner-report" component={OwnerReport} />
      <Route path="/calgary-currie" component={CalgaryCurrie} />
      <Route
        path="/calgary-currie/neighbourhood"
        component={CalgaryNeighbourhood}
      />
      <Route path="/currie-guest-guide" component={CurrieGuestGuide} />
      <Route path="/copperfield" component={Copperfield} />
      <Route
        path="/copperfield-guest-guide"
        component={CopperfieldGuestGuide}
      />
      <Route path="/copperfield-owner" component={CopperfieldOwnerEditor} />
      <Route path="/sample-guest-guide" component={SampleGuestGuide} />
      <Route path="/seton-social" component={SetonSocial} />
      <Route
        path="/seton-investment-overview"
        component={SetonInvestmentOverview}
      />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function SupabaseOwnerCallbackRedirect() {
  useEffect(() => {
    if (window.location.pathname === "/copperfield-owner") return;

    const query = new URLSearchParams(window.location.search);
    const fragment = new URLSearchParams(
      window.location.hash.replace(/^#/, "")
    );
    const isSupabaseCallback =
      query.has("code") ||
      fragment.has("access_token") ||
      fragment.has("refresh_token") ||
      fragment.get("type") === "magiclink" ||
      query.get("type") === "magiclink";

    if (!isSupabaseCallback) return;

    window.location.replace(
      `/copperfield-owner${window.location.search}${window.location.hash}`
    );
  }, []);

  return null;
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <SupabaseOwnerCallbackRedirect />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
