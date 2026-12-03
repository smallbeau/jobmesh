// Builds JobMesh agent artifacts for a deployment profile.
//
//   node tools/build_profiles.mjs --profile prod    (GitHub Pages URLs)
//   node tools/build_profiles.mjs --profile local   (localhost ports for testing)
//
// For each site it writes the profile-specific files (seeker HOCON peer URLs,
// manifest allowed_peers, links.json, peers.json, mock-router defaults), then
// runs the official agentify-website build script, which produces the resolved
// <network>.network.json and the bridge files and validates the bundle.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EMPLOYERS } from "./employer-data.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL_DIR = "/tmp/agentic-web/skills/agentify-website";
const profile = (process.argv.find((a) => a.startsWith("--profile")) || "--profile=prod").split("=")[1]
  || process.argv[process.argv.indexOf("--profile") + 1];
if (!["prod", "local"].includes(profile)) {
  console.error("usage: node tools/build_profiles.mjs --profile prod|local");
  process.exit(1);
}

const PROD_BASE = "https://smallbeau.github.io/jobmesh";
const peerUrl = (emp) => profile === "prod"
  ? `${PROD_BASE}/${emp.slug}/${emp.network}`
  : `http://localhost:${emp.port}/${emp.network}`;
const peerOrigin = (emp) => new URL(peerUrl(emp)).origin;

// Keyless default: the runtime's browser mock router; a real BYOK key upgrades
// to the BYOK router (spec §4 pluggable inference).
const MOCK_ROUTER = { base_url: "browser://mock", mock: true, byok_router: "https://api.otari.ai/api/v1" };

function patchManifest(path, patch) {
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  patch(manifest);
  writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
}

// Employers: mock-default router so their assistants also run keyless.
for (const emp of EMPLOYERS) {
  patchManifest(join(ROOT, emp.slug, "agent-manifest.json"), (m) => {
    m.llm_router = { ...MOCK_ROUTER };
    m.deployment.browser_mock = true;
  });
}

// Seeker: peer URLs, allowed peers, links, peers.json.
const seekerDir = join(ROOT, "seeker");
let hocon = readFileSync(join(seekerDir, "jobmesh_seeker.hocon.tpl"), "utf8");
for (const emp of EMPLOYERS) {
  const token = emp.slug === "employer-ops" ? "__PEER_OPS_URL__" : emp.slug === "employer-ai" ? "__PEER_AI_URL__" : "__PEER_IMPL_URL__";
  hocon = hocon.split(token).join(peerUrl(emp));
}
// The runtime derives peer tool names from the network URL path, so the
// instructions must name the profile-specific tool names.
const toolName = (emp) => new URL(peerUrl(emp)).pathname.split("/").filter(Boolean).join("_").replace(/-/g, "_");
hocon = hocon.split("__TOOL_OPS__").join(toolName(EMPLOYERS[0]));
hocon = hocon.split("__TOOL_AI__").join(toolName(EMPLOYERS[1]));
hocon = hocon.split("__TOOL_IMPL__").join(toolName(EMPLOYERS[2]));
writeFileSync(join(seekerDir, "jobmesh_seeker.hocon"), hocon);

patchManifest(join(seekerDir, "agent-manifest.json"), (m) => {
  m.llm_router = { ...MOCK_ROUTER };
  m.deployment.browser_mock = true;
  m.allowed_peers = EMPLOYERS.map(peerOrigin);
  m.linking.imports = []; // partners are named by URL in the network tools, not link slots
});

writeFileSync(join(seekerDir, "links.json"), JSON.stringify({
  version: 1,
  networks: {
    jobmesh_seeker: Object.fromEntries(EMPLOYERS.map((emp) => [emp.network, peerUrl(emp)])),
  },
}, null, 2) + "\n");

writeFileSync(join(seekerDir, "peers.json"), JSON.stringify({
  profile,
  peers: EMPLOYERS.map((emp) => ({ label: emp.brand, network: emp.network, networkUrl: peerUrl(emp) })),
}, null, 2) + "\n");

// Official build: resolved network JSON + bridge + validation.
const sites = [
  ...EMPLOYERS.map((emp) => ({ dir: join(ROOT, emp.slug), hocon: `${emp.network}.hocon` })),
  { dir: seekerDir, hocon: "jobmesh_seeker.hocon" },
];
for (const site of sites) {
  console.log(`\n=== build ${site.hocon} (${profile}) ===`);
  execFileSync("node", [join(SKILL_DIR, "scripts/build_network.mjs"), join(site.dir, site.hocon), "--manifest", join(site.dir, "agent-manifest.json")], { stdio: "inherit" });
}
console.log(`\nJobMesh ${profile} build complete.`);
