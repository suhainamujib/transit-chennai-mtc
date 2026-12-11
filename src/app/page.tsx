"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import Sidebar, { type Section } from "@/components/Sidebar";
import Dashboard from "@/components/Dashboard";
import SearchStops from "@/components/SearchStops";
import RouteDetails from "@/components/RouteDetails";
import JourneyPlanner from "@/components/JourneyPlanner";
import ApiDocs from "@/components/ApiDocs";
import { Spinner } from "@/components/ui";

// Leaflet touches `window`, so the map is client-only
const LiveMap = dynamic(() => import("@/components/LiveMap"), { ssr: false, loading: () => <Spinner label="Loading map…" /> });

export default function Home() {
  const [section, setSection] = useState<Section>("overview");
  const [menu, setMenu] = useState(false);
  const [routePreset, setRoutePreset] = useState<string>("");
  const [stopPreset, setStopPreset] = useState<string>("");
  const [liveRoute, setLiveRoute] = useState<string>("");
  // changing the key remounts a section so presets are applied
  const [nonce, setNonce] = useState(0);
  const go = (s: Section) => { setSection(s); setNonce((n) => n + 1); };

  return (
    <div className="min-h-screen bg-navy-50/40">
      <Sidebar current={section} onNavigate={(s) => { setRoutePreset(""); setStopPreset(""); setLiveRoute(""); go(s); }} open={menu} onClose={() => setMenu(false)} />
      <div className="lg:pl-64">
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-navy-100 bg-white px-4 py-3 lg:hidden">
          <button className="btn-ghost !px-2" onClick={() => setMenu(true)} aria-label="Open menu">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <span className="font-extrabold">Transit</span><span className="text-xs font-semibold uppercase text-accent">Chennai MTC</span>
        </div>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
          {section === "overview" && <Dashboard
            onSearchRoute={(r) => { setRoutePreset(r); go("route"); }}
            onSearchStop={(q) => { setStopPreset(q); go("stops"); }}
            onGo={(s) => go(s)} />}
          {section === "route" && <RouteDetails key={`r${nonce}`} presetRoute={routePreset} onTrack={(r) => { setLiveRoute(r); go("live"); }} />}
          {section === "stops" && <SearchStops key={`s${nonce}`} presetStop={stopPreset} />}
          {section === "planner" && <JourneyPlanner />}
          {section === "live" && <LiveMap key={`l${nonce}`} initialRoute={liveRoute} />}
          {section === "docs" && <ApiDocs />}
        </main>
      </div>
    </div>
  );
}
