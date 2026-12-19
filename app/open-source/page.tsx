"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  CircleDot,
  Code2,
  GitMerge,
  GitPullRequest,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { OpenSourcePullRequest, OpenSourceStats, PullRequestState } from "@/lib/github";

type ShowcaseData = {
  pullRequests: OpenSourcePullRequest[];
  stats: OpenSourceStats;
  selectedOrganizations: string[];
};

const emptyStats: OpenSourceStats = {
  total: 0,
  merged: 0,
  open: 0,
  closed: 0,
  organizations: 0,
  repositories: 0,
  additions: null,
  deletions: null,
};

const statusMeta: Record<PullRequestState, { label: string; icon: typeof Check; className: string }> = {
  merged: { label: "Merged", icon: GitMerge, className: "text-[#c7b8ff] bg-[#b19eef]/10 border-[#b19eef]/25" },
  open: { label: "Open", icon: CircleDot, className: "text-emerald-300 bg-emerald-400/10 border-emerald-400/25" },
  closed: { label: "Closed", icon: X, className: "text-rose-300 bg-rose-400/10 border-rose-400/25" },
};

export default function OpenSourcePage() {
  const [data, setData] = useState<ShowcaseData>({ pullRequests: [], stats: emptyStats, selectedOrganizations: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"all" | PullRequestState>("all");
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(9);

  useEffect(() => {
    let cancelled = false;
    let hasLoaded = false;
    let lastRequestStartedAt = 0;

    const load = async (showLoading = false) => {
      const now = Date.now();
      if (now - lastRequestStartedAt < 5_000) return;
      lastRequestStartedAt = now;

      if (showLoading) setLoading(true);

      try {
        const response = await fetch("/api/open-source", { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok || !payload.success) throw new Error(payload.message);

        if (cancelled) return;
        setData(payload.data);
        setError("");
        hasLoaded = true;
      } catch (requestError) {
        if (!cancelled && !hasLoaded) {
          setError(requestError instanceof Error ? requestError.message : "Could not load contributions.");
        }
      } finally {
        if (!cancelled && showLoading) setLoading(false);
      }
    };

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void load();
    };

    void load(true);
    window.addEventListener("focus", refreshIfVisible);
    window.addEventListener("pageshow", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", refreshIfVisible);
      window.removeEventListener("pageshow", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, []);

  useEffect(() => setVisible(9), [status, search]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return data.pullRequests.filter((pr) => {
      const matchesStatus = status === "all" || pr.state === status;
      const matchesSearch = !needle || `${pr.title} ${pr.repository.nameWithOwner}`.toLowerCase().includes(needle);
      return matchesStatus && matchesSearch;
    });
  }, [data.pullRequests, search, status]);

  const mergeRate = data.stats.total ? Math.round((data.stats.merged / data.stats.total) * 100) : 0;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050507] text-white">
      <div className="oss-grid pointer-events-none absolute inset-0 opacity-40" />
      <div className="pointer-events-none absolute -left-40 top-28 h-[30rem] w-[30rem] rounded-full bg-[#8d71eb]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-52 top-[38rem] h-[34rem] w-[34rem] rounded-full bg-cyan-400/5 blur-[140px]" />

      <section className="relative mx-auto max-w-7xl px-6 pb-14 pt-36 md:px-10 md:pb-20 md:pt-44">
        <div className="grid items-end gap-12 lg:grid-cols-[1.3fr_.7fr]">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-4 py-2 font-mono text-xs uppercase tracking-[0.2em] text-neutral-300 backdrop-blur-xl">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_16px_#34d399]" />
              Building in public
            </div>
            <h1 className="font-display max-w-4xl text-4xl font-semibold leading-[.98] tracking-[-0.055em] sm:text-6xl md:text-7xl">
              Code that lives
              <span className="block text-[#b19eef]">beyond my repos.</span>
            </h1>
            <p className="mt-7 max-w-2xl text-base leading-7 text-neutral-400 md:text-lg md:leading-8">
              A selected record of pull requests, fixes, and features I&apos;ve shipped across open-source communities.
              The data below is synced directly from GitHub.
            </p>
          </div>

          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.035] p-7 backdrop-blur-xl">
            <div className="absolute right-0 top-0 h-24 w-24 bg-[#b19eef]/15 blur-3xl" />
            <div className="flex items-center justify-between text-sm text-neutral-400">
              <span>Merge rate</span>
              <Sparkles className="h-4 w-4 text-[#b19eef]" />
            </div>
            <div className="mt-4 flex items-end gap-3">
              {loading ? (
                <span
                  className="h-[3.75rem] w-32 animate-pulse rounded-xl bg-white/[0.08]"
                  role="status"
                  aria-label="Loading merge rate"
                />
              ) : (
                <span className="font-display text-6xl font-semibold tracking-[-0.06em]">{mergeRate}%</span>
              )}
              <span className="mb-2 text-sm text-neutral-500">of showcased PRs</span>
            </div>
            <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/5">
              <div className="h-full rounded-full bg-linear-to-r from-[#8e78dd] to-[#d8d0ff] transition-all duration-1000" style={{ width: `${mergeRate}%` }} />
            </div>
            <div className="mt-7 flex flex-wrap gap-2">
              {data.selectedOrganizations.map((organization) => (
                <span key={organization} className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 font-mono text-xs text-neutral-300">
                  @{organization}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-6 md:px-10" aria-label="Contribution statistics">
        <div className="grid overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/[0.025] sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Pull requests" value={data.stats.total} icon={GitPullRequest} loading={loading} />
          <Stat label="Merged" value={data.stats.merged} icon={GitMerge} loading={loading} accent />
          <Stat label="Open now" value={data.stats.open} icon={CircleDot} loading={loading} />
          <Stat label="Repositories" value={data.stats.repositories} icon={Code2} loading={loading} />
        </div>
        {data.stats.additions !== null && (
          <div className="mt-4 flex justify-end gap-5 font-mono text-xs text-neutral-500">
            <span className="text-emerald-400/80">+{data.stats.additions.toLocaleString()} additions</span>
            <span className="text-rose-400/80">−{(data.stats.deletions || 0).toLocaleString()} deletions</span>
          </div>
        )}
      </section>

      <section className="relative mx-auto max-w-7xl px-6 py-24 md:px-10 md:py-32">
        <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#b19eef]">The contribution log</p>
            <h2 className="font-display mt-3 text-3xl font-semibold tracking-[-0.04em] md:text-5xl">Pull requests, with receipts.</h2>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search PRs or repos"
              aria-label="Search pull requests"
              className="h-12 w-full rounded-full border border-white/10 bg-white/[0.04] pl-11 pr-4 text-sm text-white outline-none transition focus:border-[#b19eef]/50 focus:bg-white/[0.07]"
            />
          </div>
        </div>

        <div className="mb-8 flex flex-wrap gap-2">
          {(["all", "merged", "open", "closed"] as const).map((filter) => {
            const count = filter === "all" ? data.stats.total : data.stats[filter];
            return (
              <button
                key={filter}
                onClick={() => setStatus(filter)}
                className={`rounded-full border px-4 py-2 text-sm capitalize transition ${status === filter ? "border-[#b19eef]/60 bg-[#b19eef] text-[#100b1d]" : "border-white/10 bg-white/[0.03] text-neutral-400 hover:border-white/20 hover:text-white"}`}
              >
                {filter} <span className="ml-1 opacity-60">{count}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => <SkeletonCard key={index} />)}
          </div>
        ) : error ? (
          <div className="rounded-[1.75rem] border border-rose-400/20 bg-rose-400/5 p-10 text-center text-rose-200">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.025] p-14 text-center text-neutral-400">
            No pull requests match this view.
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filtered.slice(0, visible).map((pullRequest, index) => (
                <PullRequestCard key={pullRequest.id} pullRequest={pullRequest} index={index} />
              ))}
            </div>
            {visible < filtered.length && (
              <div className="mt-10 text-center">
                <button onClick={() => setVisible((current) => current + 9)} className="rounded-full border border-white/15 bg-white/[0.04] px-7 py-3 text-sm text-neutral-200 transition hover:border-[#b19eef]/40 hover:bg-[#b19eef]/10">
                  Load more contributions
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <section className="relative mx-auto max-w-7xl px-6 pb-28 md:px-10">
        <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-[#b19eef] p-8 text-[#100d18] md:p-14">
          <div className="grid items-end gap-8 md:grid-cols-[1fr_auto]">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] opacity-60">The work continues</p>
              <h2 className="font-display mt-4 max-w-3xl text-4xl font-semibold tracking-[-0.05em] md:text-6xl">Have a hard problem worth opening?</h2>
            </div>
            <Link href="/#contact" className="inline-flex w-fit items-center gap-2 rounded-full bg-[#0c0b10] px-6 py-3.5 text-sm font-medium text-white transition hover:scale-[1.03]">
              Let&apos;s talk <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value, icon: Icon, loading, accent = false }: { label: string; value: number; icon: typeof GitPullRequest; loading: boolean; accent?: boolean }) {
  return (
    <div className="group relative min-h-[12.5rem] border-b border-white/10 p-7 last:border-0 sm:border-r lg:border-b-0 lg:p-8" aria-busy={loading}>
      <Icon className={`mb-8 h-5 w-5 ${accent ? "text-[#b19eef]" : "text-neutral-500"}`} />
      {loading ? (
        <div className="h-12 w-20 animate-pulse rounded-lg bg-white/[0.08]" role="status">
          <span className="sr-only">Loading {label}</span>
        </div>
      ) : (
        <div className="font-display text-5xl font-semibold tracking-[-0.055em]">{value.toLocaleString()}</div>
      )}
      <div className="mt-2 text-sm text-neutral-500">{label}</div>
    </div>
  );
}

function PullRequestCard({ pullRequest, index }: { pullRequest: OpenSourcePullRequest; index: number }) {
  const meta = statusMeta[pullRequest.state];
  const StatusIcon = meta.icon;
  return (
    <a
      href={pullRequest.url}
      target="_blank"
      rel="noreferrer"
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
      className="oss-card-enter group flex min-h-72 flex-col rounded-[1.6rem] border border-white/10 bg-white/[0.028] p-6 backdrop-blur-sm transition duration-300 hover:-translate-y-1 hover:border-[#b19eef]/35 hover:bg-white/[0.055]"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <img src={pullRequest.organization.avatarUrl} alt="" className="h-9 w-9 rounded-xl bg-white/10 object-cover" />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-neutral-200">{pullRequest.repository.nameWithOwner}</div>
            <div className="mt-0.5 font-mono text-[11px] text-neutral-600">PR #{pullRequest.number}</div>
          </div>
        </div>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-neutral-600 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#b19eef]" />
      </div>
      <h3 className="font-display mt-7 line-clamp-3 text-xl font-medium leading-snug tracking-[-0.025em] text-neutral-100">{pullRequest.title}</h3>
      <div className="mt-auto flex items-end justify-between gap-3 pt-8">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${meta.className}`}>
          <StatusIcon className="h-3 w-3" /> {meta.label}
        </span>
        <time className="font-mono text-[10px] uppercase tracking-wider text-neutral-600" dateTime={pullRequest.mergedAt || pullRequest.updatedAt}>
          {new Intl.DateTimeFormat("en", { month: "short", year: "numeric" }).format(new Date(pullRequest.mergedAt || pullRequest.updatedAt))}
        </time>
      </div>
    </a>
  );
}

function SkeletonCard() {
  return <div className="h-72 animate-pulse rounded-[1.6rem] border border-white/5 bg-white/[0.025] p-6"><div className="h-9 w-40 rounded-lg bg-white/5" /><div className="mt-8 h-5 w-full rounded bg-white/5" /><div className="mt-3 h-5 w-3/4 rounded bg-white/5" /></div>;
}
