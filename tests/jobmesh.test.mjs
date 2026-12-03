// JobMesh end-to-end local test (no LLM key, no browser):
// serves all four sites with the official serve_site.mjs, then runs the
// seeker discovery protocol (manifest -> exact network -> network definition
// -> job feed), filtering, ranking, comparison, drafting and a confirmed
// demo submission. Also validates every manifest and network definition.
//
// Run from the jobmesh root after a local build:
//   node tools/build_profiles.mjs --profile local
//   node tests/jobmesh.test.mjs
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EMPLOYERS } from "../tools/employer-data.mjs";
import { discoverPeer, App } from "../seeker/app.js";
import { effectiveFilters, filterJobs, rankJobs } from "../seeker/match.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL_DIR = "/tmp/agentic-web/skills/agentify-website";
const SEEKER_PORT = 8080;

let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
  if (!cond) failures += 1;
}

function serve(dir, port) {
  const proc = spawn("node", [join(SKILL_DIR, "scripts/serve_site.mjs"), dir, "--port", String(port)], { stdio: ["ignore", "pipe", "pipe"] });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`server on ${port} did not start`)), 10000);
    proc.stdout.on("data", (d) => {
      if (String(d).includes(String(port))) { clearTimeout(timer); resolve(proc); }
    });
    proc.stderr.on("data", (d) => process.stderr.write(`[serve ${port}] ${d}`));
    proc.on("exit", (code) => reject(new Error(`server on ${port} exited ${code}`)));
  });
}

async function waitFor(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no response from ${url}`);
}

const servers = [];
try {
  // Static validation: manifests + network definitions.
  for (const emp of EMPLOYERS) {
    const manifest = JSON.parse(readFileSync(join(ROOT, emp.slug, "agent-manifest.json"), "utf8"));
    const net = manifest.networks.find((n) => n.name === emp.network);
    check(`${emp.slug} manifest lists ${emp.network}`, !!net && net.front_man === emp.frontMan);
    const def = JSON.parse(readFileSync(join(ROOT, emp.slug, `${emp.network}.network.json`), "utf8"));
    check(`${emp.slug} network definition has front agent`, (def.tools || []).some((t) => t.name === emp.frontMan));
    check(`${emp.slug} mock-default router`, manifest.llm_router.mock === true && manifest.llm_router.base_url === "browser://mock");
  }
  const seekerManifest = JSON.parse(readFileSync(join(ROOT, "seeker/agent-manifest.json"), "utf8"));
  check("seeker manifest allowed_peers covers 3 employer origins", seekerManifest.allowed_peers.length === 3, seekerManifest.allowed_peers.join(", "));
  const seekerDef = JSON.parse(readFileSync(join(ROOT, "seeker/jobmesh_seeker.network.json"), "utf8"));
  const seekerAgent = seekerDef.tools.find((t) => t.name === "seeker_agent");
  check("seeker network has 3 agents", seekerDef.tools.length === 3);
  check("seeker_agent calls 3 peer networks + matcher + writer", seekerAgent.tools.length === 5, seekerAgent.tools.join(", "));

  // Serve all four sites.
  for (const emp of EMPLOYERS) servers.push(await serve(join(ROOT, emp.slug), emp.port));
  servers.push(await serve(join(ROOT, "seeker"), SEEKER_PORT));
  for (const emp of EMPLOYERS) await waitFor(`http://localhost:${emp.port}/agent-manifest.json`);
  await waitFor(`http://localhost:${SEEKER_PORT}/peers.json`);
  check("all four sites serve manifests", true);

  // CORS: cross-origin fetch of a peer manifest must carry CORS headers.
  const corsRes = await fetch(`http://localhost:${EMPLOYERS[0].port}/agent-manifest.json`, { headers: { Origin: `http://localhost:${SEEKER_PORT}` } });
  check("employer manifest serves CORS header", !!corsRes.headers.get("access-control-allow-origin"), corsRes.headers.get("access-control-allow-origin") || "missing");

  // Discovery protocol per spec §3.2.
  const peers = JSON.parse(readFileSync(join(ROOT, "seeker/peers.json"), "utf8")).peers;
  check("peers.json lists 3 peers", peers.length === 3);
  const profile = { name: "Alex Demo", email: "alex@example.com", targetRole: "Operations Engineer", city: "Leshan", minSalaryK: 6, skills: ["Linux", "Docker", "MySQL", "RAG"], experienceYears: 5, summary: "operations and AI-application delivery" };
  const filters = effectiveFilters(profile, "Operations jobs in Leshan paying at least 6K with Linux or Docker");
  const all = [];
  for (const peer of peers) {
    const found = await discoverPeer(peer);
    check(`discover ${peer.network}: exact network + front agent validated`, found.network === peer.network && found.agents.includes(found.frontMan), `${found.jobs.length} jobs`);
    const matched = filterJobs(found.jobs, filters);
    console.log(`      ${peer.label}: ${matched.length} match(es)`);
    all.push(...matched);
  }
  const ranked = rankJobs(profile, all);
  check("cross-site search returns matches", ranked.length >= 3, `${ranked.length} matches`);
  check("top match is a Leshan role at/above the salary floor", ranked[0].city === "Leshan" && ranked[0].salaryMaxK >= 6, `${ranked[0].title} (${ranked[0].match.score}/100)`);
  const employersHit = new Set(ranked.map((j) => j.network));
  check("matches span at least two employer sites", employersHit.size >= 2, [...employersHit].join(", "));

  // Comparison + draft + confirmed submission through App.page.
  App.page.setProfile(profile);
  const cmp = App.page.compare({ jobs: ranked.slice(0, 3) });
  check("comparison returns rows + recommendation", cmp.ok && cmp.rows.length >= 8 && /Best overall fit/.test(cmp.recommendation), cmp.recommendation);
  const draft = App.page.draft({ job: ranked[0] });
  check("draft generated for top match", draft.ok && draft.draft.includes(ranked[0].title) && draft.draft.includes("Alex Demo"));
  const version = App.page.getProfile().version;
  const submitted = App.page.submit({ job: ranked[0], expectedVersion: version });
  check("confirmed demo submission recorded", submitted.ok && /^JM-/.test(submitted.submission.id), submitted.submission?.id);
  const dupe = App.page.submit({ job: ranked[0], expectedVersion: App.page.getProfile().version });
  check("duplicate submission refused", dupe.ok === false, dupe.reason);

  // Employer-side search parsing (what the mock router drives).
  const { searchJobs } = await import("../employer-ops/jobs.js");
  const parsed = searchJobs({ request: "Linux jobs in Leshan at least 6K" });
  check("employer search parses plain-language request", parsed.ok && parsed.count >= 2 && parsed.jobs.every((j) => j.city === "Leshan"), `${parsed.count} jobs`);
} catch (error) {
  console.error("ERROR", error);
  failures += 1;
} finally {
  for (const s of servers) s.kill();
}
console.log(failures ? `\n${failures} FAILURE(S)` : "\nALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
