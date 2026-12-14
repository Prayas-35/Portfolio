export type PullRequestState = "open" | "merged" | "closed";

export interface OpenSourcePullRequest {
  id: string;
  number: number;
  title: string;
  url: string;
  state: PullRequestState;
  isDraft: boolean;
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  additions: number | null;
  deletions: number | null;
  changedFiles: number | null;
  repository: {
    name: string;
    nameWithOwner: string;
    url: string;
    description: string | null;
    stars: number | null;
    language: { name: string; color: string | null } | null;
  };
  organization: {
    login: string;
    avatarUrl: string;
  };
}

export interface OpenSourceStats {
  total: number;
  merged: number;
  open: number;
  closed: number;
  organizations: number;
  repositories: number;
  additions: number | null;
  deletions: number | null;
}

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";
const GITHUB_REST_URL = "https://api.github.com";

const graphqlQuery = `
  query PortfolioPullRequests($query: String!, $cursor: String) {
    search(query: $query, type: ISSUE, first: 100, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      nodes {
        ... on PullRequest {
          id number title url state isDraft mergedAt createdAt updatedAt
          additions deletions changedFiles
          repository {
            name nameWithOwner description url stargazerCount
            primaryLanguage { name color }
            owner { login avatarUrl }
          }
        }
      }
    }
  }
`;

type GraphqlNode = {
  id: string;
  number: number;
  title: string;
  url: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  isDraft: boolean;
  mergedAt: string | null;
  createdAt: string;
  updatedAt: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  repository: {
    name: string;
    nameWithOwner: string;
    description: string | null;
    url: string;
    stargazerCount: number;
    primaryLanguage: { name: string; color: string | null } | null;
    owner: { login: string; avatarUrl: string };
  };
};

function githubHeaders(token?: string) {
  return {
    Accept: "application/vnd.github+json",
    "User-Agent": "Prayas-portfolio",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function fetchWithGraphql(username: string, token: string) {
  const pullRequests: OpenSourcePullRequest[] = [];
  let cursor: string | null = null;
  let hasNextPage = true;

  while (hasNextPage && pullRequests.length < 1000) {
    const response: Response = await fetch(GITHUB_GRAPHQL_URL, {
      method: "POST",
      headers: { ...githubHeaders(token), "Content-Type": "application/json" },
      body: JSON.stringify({
        query: graphqlQuery,
        variables: { query: `author:${username} is:pr is:public sort:updated-desc`, cursor },
      }),
      next: { revalidate: 3600 },
    });

    if (!response.ok) throw new Error(`GitHub GraphQL returned ${response.status}`);
    const payload = await response.json();
    if (payload.errors?.length) throw new Error(payload.errors[0].message);

    const search = payload.data.search as {
      nodes: GraphqlNode[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    };

    pullRequests.push(...search.nodes.filter(Boolean).map((pr) => ({
      id: pr.id,
      number: pr.number,
      title: pr.title,
      url: pr.url,
      state: (pr.mergedAt ? "merged" : pr.state === "OPEN" ? "open" : "closed") as PullRequestState,
      isDraft: pr.isDraft,
      createdAt: pr.createdAt,
      updatedAt: pr.updatedAt,
      mergedAt: pr.mergedAt,
      additions: pr.additions,
      deletions: pr.deletions,
      changedFiles: pr.changedFiles,
      repository: {
        name: pr.repository.name,
        nameWithOwner: pr.repository.nameWithOwner,
        url: pr.repository.url,
        description: pr.repository.description,
        stars: pr.repository.stargazerCount,
        language: pr.repository.primaryLanguage,
      },
      organization: pr.repository.owner,
    })));

    cursor = search.pageInfo.endCursor;
    hasNextPage = search.pageInfo.hasNextPage;
  }

  return pullRequests;
}

type RestSearchItem = {
  id: number;
  number: number;
  title: string;
  html_url: string;
  state: "open" | "closed";
  draft?: boolean;
  created_at: string;
  updated_at: string;
  repository_url: string;
  pull_request?: { merged_at?: string | null };
};

async function fetchWithRest(username: string, token?: string) {
  const pullRequests: OpenSourcePullRequest[] = [];

  for (let page = 1; page <= 10; page += 1) {
    const query = encodeURIComponent(`author:${username} is:pr is:public sort:updated-desc`);
    const response = await fetch(`${GITHUB_REST_URL}/search/issues?q=${query}&per_page=100&page=${page}`, {
      headers: githubHeaders(token),
      next: { revalidate: 3600 },
    });
    if (!response.ok) throw new Error(`GitHub REST returned ${response.status}`);

    const payload = await response.json() as { items: RestSearchItem[] };
    pullRequests.push(...payload.items.map((pr) => {
      const [owner, repo] = pr.repository_url.split("/").slice(-2);
      const mergedAt = pr.pull_request?.merged_at ?? null;
      return {
        id: String(pr.id),
        number: pr.number,
        title: pr.title,
        url: pr.html_url,
        state: mergedAt ? "merged" as const : pr.state,
        isDraft: Boolean(pr.draft),
        createdAt: pr.created_at,
        updatedAt: pr.updated_at,
        mergedAt,
        additions: null,
        deletions: null,
        changedFiles: null,
        repository: {
          name: repo,
          nameWithOwner: `${owner}/${repo}`,
          url: `https://github.com/${owner}/${repo}`,
          description: null,
          stars: null,
          language: null,
        },
        organization: {
          login: owner,
          avatarUrl: `https://github.com/${owner}.png?size=96`,
        },
      };
    }));

    if (payload.items.length < 100) break;
  }

  return pullRequests;
}

export async function fetchGitHubPullRequests() {
  const username = process.env.GITHUB_USERNAME || "Prayas-35";
  const token = process.env.GITHUB_TOKEN;
  return token ? fetchWithGraphql(username, token) : fetchWithRest(username);
}

export function calculateOpenSourceStats(pullRequests: OpenSourcePullRequest[]): OpenSourceStats {
  const hasLineStats = pullRequests.some((pr) => pr.additions !== null);
  return {
    total: pullRequests.length,
    merged: pullRequests.filter((pr) => pr.state === "merged").length,
    open: pullRequests.filter((pr) => pr.state === "open").length,
    closed: pullRequests.filter((pr) => pr.state === "closed").length,
    organizations: new Set(pullRequests.map((pr) => pr.organization.login.toLowerCase())).size,
    repositories: new Set(pullRequests.map((pr) => pr.repository.nameWithOwner.toLowerCase())).size,
    additions: hasLineStats ? pullRequests.reduce((sum, pr) => sum + (pr.additions || 0), 0) : null,
    deletions: hasLineStats ? pullRequests.reduce((sum, pr) => sum + (pr.deletions || 0), 0) : null,
  };
}
