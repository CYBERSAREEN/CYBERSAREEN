// Reads public GitHub numbers into profile/data/github.json. Without a token it says so and leaves.
import { writeFile, mkdir, readFile } from "node:fs/promises";
const { username } = JSON.parse(await readFile(new URL("./config.json", import.meta.url)));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log("No GITHUB_TOKEN: cards will use sample data."); process.exit(0); }
const query = `query($u:String!){user(login:$u){followers{totalCount}
 contributionsCollection{totalCommitContributions totalPullRequestContributions totalIssueContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}
 repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){totalCount nodes{stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}}}`;
const r = await fetch("https://api.github.com/graphql", { method: "POST", headers: { Authorization: `bearer ${token}` }, body: JSON.stringify({ query, variables: { u: username } }) });
const j = await r.json();
if (!r.ok || j.errors || !j.data?.user) { console.error("GitHub API failed:", r.status, j.errors ?? j.message); process.exit(1); }
const u = j.data.user, c = u.contributionsCollection, langs = {};
for (const n of u.repositories.nodes) for (const e of n.languages.edges) langs[e.node.name] = (langs[e.node.name] ?? 0) + e.size;
const levels = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];
await mkdir(new URL("./data/", import.meta.url), { recursive: true });
await writeFile(new URL("./data/github.json", import.meta.url), JSON.stringify({
  commits: c.totalCommitContributions, prs: c.totalPullRequestContributions, issues: c.totalIssueContributions,
  stars: u.repositories.nodes.reduce((a, n) => a + n.stargazerCount, 0), repos: u.repositories.totalCount, followers: u.followers.totalCount,
  total: c.contributionCalendar.totalContributions, langs,
  weeks: c.contributionCalendar.weeks.map(w => w.contributionDays.map(d => [d.date, d.contributionCount, levels.indexOf(d.contributionLevel)])),
}));
console.log("Saved profile/data/github.json");
