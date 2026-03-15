"use client";

import Link from "next/link";
import { ArrowUpRight, FileText, Radar, Users } from "lucide-react";
import AppShell from "@/components/AppShell";

const FEATURE_ITEMS = [
  {
    title: "Live Emotion Stream",
    description: "Continuous classroom signals from active participants.",
    icon: Radar,
  },
  {
    title: "Teacher Decisions",
    description: "Alert thresholds and insight prompts during the lesson.",
    icon: Users,
  },
  {
    title: "Session Reports",
    description: "One-click PDF summary after each class session.",
    icon: FileText,
  },
];

export default function HomeLandingPage() {
  return (
    <AppShell
      eyebrow="Emotion-Aware Learning OS"
      title="Modern Classroom Intelligence"
      subtitle="Launch the teacher dashboard, create a class code, and run live engagement tracking."
      headerActions={<Link href="/create-class" className="btn-primary btn-compact">Create Class</Link>}
    >
      <section className="grid gap-4 xl:grid-cols-[1.2fr,0.8fr]">
        <article className="app-card p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--brand)]">
            Classroom Control
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-[-0.03em]">
            Track class mood in real time, without storing face data.
          </h2>
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">
            Start a session and monitor live engagement, confusion, and distraction
            trends directly from the teacher dashboard.
          </p>
          <div className="mt-5 grid gap-2 sm:grid-cols-3">
            <MetricChip label="Live Signals" value="2s cadence" />
            <MetricChip label="Role Views" value="Unified Dashboard" />
            <MetricChip label="Output" value="PDF Session Report" />
          </div>
        </article>

        <article className="app-card p-5 sm:p-6">
          <h2 className="text-lg font-bold tracking-tight">Quick Start</h2>
          <div className="mt-4 grid gap-3">
            <Link href="/create-class" className="app-card-soft px-3 py-3 text-sm transition hover:border-[var(--border-strong)]">
              <p className="font-semibold text-[var(--foreground)]">I am a teacher</p>
              <p className="mt-1 text-[var(--muted-foreground)]">
                Create a class room, start session, and monitor analytics.
              </p>
            </Link>
          </div>
        </article>
      </section>

      <section className="grid gap-4 sm:grid-cols-1">
        <EntryCard
          title="Create a Class"
          description="Start teacher console, class controls, and reporting."
          href="/create-class"
          cta="Open Teacher Flow"
        />
      </section>

      <section className="app-card p-5 sm:p-6">
        <h2 className="text-lg font-bold tracking-tight">Core Features</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {FEATURE_ITEMS.map((item) => (
            <article key={item.title} className="app-card-soft p-3">
              <item.icon size={18} className="text-[var(--brand)]" />
              <h3 className="mt-2 text-sm font-bold uppercase tracking-[0.14em] text-[var(--brand)]">{item.title}</h3>
              <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>
    </AppShell>
  );
}

type EntryCardProps = {
  title: string;
  description: string;
  href: string;
  cta: string;
};

function EntryCard({ title, description, href, cta }: EntryCardProps) {
  return (
    <article className="app-card p-5 sm:p-6">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">{description}</p>
      <Link href={href} className="btn-primary btn-compact mt-4 inline-flex">
        {cta} <ArrowUpRight size={14} aria-hidden="true" />
      </Link>
    </article>
  );
}

type MetricChipProps = {
  label: string;
  value: string;
};

function MetricChip({ label, value }: MetricChipProps) {
  return (
    <div className="metric-card px-3 py-2.5">
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.13em] text-[var(--muted-foreground)]">
        {label}
      </p>
      <p className="mt-1 text-sm font-bold text-[var(--foreground)]">{value}</p>
    </div>
  );
}
