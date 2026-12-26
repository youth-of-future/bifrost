import { lazy } from "react";
import type { ComponentType } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "./layouts/AppShell";
import { Overview } from "./pages/Overview";
import { ExploreProgrammes } from "./pages/ExploreProgrammes";
import { Calendar } from "./pages/Calendar";
import { PlannedPage } from "./pages/PlannedPage";
import { DataPrivacy } from "./pages/DataPrivacy";
import { NotFound } from "./pages/NotFound";
import { ALL_NAV_ITEMS } from "./layouts/navigation";

/** Discovery detail pages and the personal planner load on first use, so the catalogue opens as fast as before. */
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) => lazy(() => load().then((m) => ({ default: m[name] })));
const ProgrammeProfile = page(() => import("./pages/ProgrammeProfile"), "ProgrammeProfile");
const ExploreScholarships = page(() => import("./pages/ExploreScholarships"), "ExploreScholarships");
const ScholarshipProfile = page(() => import("./pages/ScholarshipProfile"), "ScholarshipProfile");
const Compare = page(() => import("./pages/Compare"), "Compare");
const Countries = page(() => import("./pages/Countries"), "Countries");
const CountryProfile = page(() => import("./pages/CountryProfile"), "CountryProfile");
const ResearchExplorer = page(() => import("./pages/ResearchExplorer"), "ResearchExplorer");
const Tasks = page(() => import("./pages/Tasks"), "Tasks");
const Shortlist = page(() => import("./pages/Shortlist"), "Shortlist");
const Applications = page(() => import("./pages/Applications"), "Applications");
const ApplicationDetail = page(() => import("./pages/ApplicationDetail"), "ApplicationDetail");
const Documents = page(() => import("./pages/Documents"), "Documents");
const Referees = page(() => import("./pages/Referees"), "Referees");
const Finances = page(() => import("./pages/Finances"), "Finances");
const Profile = page(() => import("./pages/Profile"), "Profile");
const BackupRestore = page(() => import("./pages/BackupRestore"), "BackupRestore");
const AboutBifrost = page(() => import("./pages/AboutBifrost"), "AboutBifrost");

/** HashRouter is used deliberately: it needs no server-side route rewriting, so the app works unmodified
 * on a static host (decision D-52). Any navigation item still marked planned is routed to a placeholder
 * generated from the navigation config, so the menu and the routes cannot drift apart. */
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Overview />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="programmes" element={<ExploreProgrammes />} />
          <Route path="programmes/:id" element={<ProgrammeProfile />} />
          <Route path="scholarships" element={<ExploreScholarships />} />
          <Route path="scholarships/:id" element={<ScholarshipProfile />} />
          <Route path="compare" element={<Compare />} />
          <Route path="countries" element={<Countries />} />
          <Route path="countries/:name" element={<CountryProfile />} />
          <Route path="research" element={<ResearchExplorer />} />
          <Route path="shortlist" element={<Shortlist />} />
          <Route path="applications" element={<Applications />} />
          <Route path="applications/:id" element={<ApplicationDetail />} />
          <Route path="documents" element={<Documents />} />
          <Route path="referees" element={<Referees />} />
          <Route path="finances" element={<Finances />} />
          <Route path="settings/profile" element={<Profile />} />
          <Route path="settings/backup" element={<BackupRestore />} />
          <Route path="settings/data" element={<DataPrivacy />} />
          <Route path="settings/about" element={<AboutBifrost />} />
          {ALL_NAV_ITEMS.filter((i) => i.planned).map((item) => (
            <Route key={item.to} path={item.to.slice(1)} element={<PlannedPage item={item} />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
