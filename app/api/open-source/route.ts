import { NextResponse } from "next/server";
import { calculateOpenSourceStats, fetchGitHubPullRequests } from "@/lib/github";
import { getOpenSourceSettingsModel } from "@/lib/models/schema";

export const dynamic = "force-dynamic";

function defaultOrganizations() {
  return (process.env.GITHUB_SHOWCASE_ORGS || "meshery")
    .split(",")
    .map((organization) => organization.trim())
    .filter(Boolean);
}

async function getSelectedOrganizations() {
  const Settings = await getOpenSourceSettingsModel();
  const settings = await Settings.findOne({ key: "showcase" })
    .select({ selectedOrganizations: 1, _id: 0 })
    .lean()
    .exec() as { selectedOrganizations?: string[] } | null;
  return settings?.selectedOrganizations?.length
    ? settings.selectedOrganizations as string[]
    : defaultOrganizations();
}

export async function GET(request: Request) {
  try {
    const allPullRequests = await fetchGitHubPullRequests();
    const selectedOrganizations = await getSelectedOrganizations();
    const selected = new Set(selectedOrganizations.map((org) => org.toLowerCase()));
    const pullRequests = allPullRequests.filter((pr) => selected.has(pr.organization.login.toLowerCase()));
    const availableOrganizations = Array.from(
      new Map(allPullRequests.map((pr) => [pr.organization.login.toLowerCase(), pr.organization])).values()
    ).sort((a, b) => a.login.localeCompare(b.login));
    const isAdmin = new URL(request.url).searchParams.get("mode") === "admin";

    return NextResponse.json({
      success: true,
      data: {
        pullRequests,
        stats: calculateOpenSourceStats(pullRequests),
        selectedOrganizations,
        ...(isAdmin ? { availableOrganizations, allPullRequestCount: allPullRequests.length } : {}),
      },
    });
  } catch (error) {
    console.error("Failed to load open-source contributions", error);
    return NextResponse.json(
      { success: false, message: "Could not load GitHub contributions right now." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json() as { selectedOrganizations?: unknown };
    if (!Array.isArray(body.selectedOrganizations) || !body.selectedOrganizations.every((org) => typeof org === "string")) {
      return NextResponse.json({ success: false, message: "selectedOrganizations must be a list of names." }, { status: 400 });
    }

    const selectedOrganizations = Array.from(new Set(
      body.selectedOrganizations.map((org) => org.trim()).filter(Boolean)
    ));
    const Settings = await getOpenSourceSettingsModel();
    const settings = await Settings.findOneAndUpdate(
      { key: "showcase" },
      { $set: { selectedOrganizations } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return NextResponse.json({ success: true, data: settings });
  } catch (error) {
    console.error("Failed to save open-source settings", error);
    return NextResponse.json({ success: false, message: "Could not save showcase settings." }, { status: 500 });
  }
}
