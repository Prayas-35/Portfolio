"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, GitPullRequest, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/src/hooks/use-toast";

type Organization = { login: string; avatarUrl: string };
type AdminData = {
  availableOrganizations: Organization[];
  selectedOrganizations: string[];
  allPullRequestCount: number;
  stats: { total: number; merged: number; open: number; repositories: number };
};

export default function OpenSourceAdminPage() {
  const [data, setData] = useState<AdminData | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/open-source?mode=admin", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message);
      setData(payload.data);
      setSelected(payload.data.selectedOrganizations);
    } catch (error) {
      toast({ title: "Could not load GitHub data", description: error instanceof Error ? error.message : "Try again shortly.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const organizations = useMemo(() => data?.availableOrganizations.filter((org) => org.login.toLowerCase().includes(search.toLowerCase())) || [], [data, search]);
  const isDirty = JSON.stringify([...selected].sort()) !== JSON.stringify([...(data?.selectedOrganizations || [])].sort());

  const toggle = (login: string) => {
    setSelected((current) => current.includes(login) ? current.filter((org) => org !== login) : [...current, login]);
  };

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/open-source", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedOrganizations: selected }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message);
      setData((current) => current ? { ...current, selectedOrganizations: selected } : current);
      toast({ title: "Showcase updated", description: `${selected.length} organization${selected.length === 1 ? "" : "s"} will appear publicly.` });
    } catch (error) {
      toast({ title: "Could not save selection", description: error instanceof Error ? error.message : "Try again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-purple-300">GitHub sync</p>
          <h1 className="text-4xl font-bold tracking-tight text-white">Open-source showcase</h1>
          <p className="mt-2 text-gray-400">Choose which GitHub organizations count toward the public showcase and its statistics.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={load} disabled={loading} className="border-gray-700 bg-gray-900 text-gray-200 hover:bg-gray-800">
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <a href="/open-source" target="_blank" rel="noreferrer">
            <Button className="bg-purple-500 text-black hover:bg-purple-400">View page <ExternalLink className="ml-2 h-4 w-4" /></Button>
          </a>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStat label="Discovered PRs" value={data?.allPullRequestCount} />
        <AdminStat label="Showcased PRs" value={data?.stats.total} />
        <AdminStat label="Merged" value={data?.stats.merged} />
        <AdminStat label="Selected orgs" value={selected.length} />
      </div>

      <Card className="border-gray-800 bg-gray-900/60 text-white backdrop-blur-xl">
        <CardHeader className="gap-4 border-b border-gray-800 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-xl">Organizations & repository owners</CardTitle>
            <p className="mt-1 text-sm text-gray-400">Only pull requests belonging to selected owners are published.</p>
          </div>
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find an organization" className="border-gray-700 bg-gray-950 pl-9" />
          </div>
        </CardHeader>
        <CardContent className="p-5">
          {loading ? (
            <div className="py-16 text-center text-gray-500">Fetching your contribution history from GitHub…</div>
          ) : organizations.length === 0 ? (
            <div className="py-16 text-center text-gray-500">No matching organizations found.</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {organizations.map((organization) => {
                const active = selected.includes(organization.login);
                return (
                  <button key={organization.login} onClick={() => toggle(organization.login)} className={`flex items-center gap-4 rounded-xl border p-4 text-left transition ${active ? "border-purple-400/50 bg-purple-400/10" : "border-gray-800 bg-gray-950/50 hover:border-gray-700"}`}>
                    <img src={organization.avatarUrl} alt="" className="h-11 w-11 rounded-xl bg-gray-800" />
                    <span className="min-w-0 flex-1 truncate font-medium">{organization.login}</span>
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full border ${active ? "border-purple-400 bg-purple-400 text-black" : "border-gray-700"}`}>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-gray-800 pt-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-sm text-gray-400"><GitPullRequest className="h-4 w-4" /> Changes update the counts and cards on the public page.</div>
            <Button onClick={save} disabled={!isDirty || saving || loading} className="min-w-36 bg-purple-500 text-black hover:bg-purple-400 disabled:opacity-50">
              {saving ? "Saving…" : isDirty ? "Save selection" : "Saved"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function AdminStat({ label, value }: { label: string; value?: number }) {
  return <div className="rounded-2xl border border-gray-800 bg-gray-900/60 p-5"><div className="text-3xl font-bold text-white">{value === undefined ? "—" : value.toLocaleString()}</div><div className="mt-1 text-sm text-gray-500">{label}</div></div>;
}
