# JobMesh — cross-site job-search agent network

JobMesh is an entry for the Open Agentic Web Challenge (deadline 2027-01-11).
It is a network of four agent sites built on the Worldwide Agentic Web MVP
profile: one job-seeker hub and three fictional demo employer sites. The
seeker's personal agent discovers each employer's published agent network,
searches its jobs in the visitor's browser, ranks and compares matches
against the visitor's profile, drafts applications, and records a demo
submission only after the visitor confirms.

**Live demo:** https://smallbeau.github.io/jobmesh/ (seeker hub:
https://smallbeau.github.io/jobmesh/seeker/)

## Sites

| Site | Network | Front agent | Role |
|---|---|---|---|
| `seeker/` | `jobmesh_seeker` | `seeker_agent` (+ `matcher`, `writer`) | Personal job-search agent: profile, cross-site search, comparison, drafting, confirmed submission |
| `employer-ops/` | `ops_jobs` | `ops_agent` | Employer A — CloudOps (demo): SRE / Linux ops / Kubernetes / DBA roles |
| `employer-ai/` | `ai_jobs` | `ai_agent` | Employer B — AgentWorks (demo): AI agent / RAG / LLM ops roles |
| `employer-impl/` | `impl_jobs` | `impl_agent` | Employer C — HealthIT Systems (demo): implementation / deployment / support roles |

All employers and postings are fictional demo data (Leshan/Chengdu/Remote,
salaries in CNY K/month with approximate USD hints at ¥7.2 ≈ $1).

## How it works

1. Each employer publishes `agent-manifest.json` and a resolved network
   definition (`<network>.network.json`, built from its `.hocon` source with
   the official agentify-website build script). Public job reads
   (`get_site_state`, `search_jobs`, `get_job`) are shared cross-site through
   the action bridge; the irreversible `apply_to_job` write stays on the
   employer's own page behind visitor confirmation.
2. The seeker network names the three employer network URLs as peer tools.
   The browser runtime fetches each employer's manifest, requires an exact
   network-name match, validates the definition, and runs the employer's
   agent in the seeker's browser — after per-origin visitor consent, on the
   seeker's inference settings. The visitor's API key and private profile
   fields are never sent to employer sites.
3. Inference is pluggable (spec §4): every site defaults to the keyless
   browser mock router (`browser://mock`) so judges can run the full flow
   without a key; adding a BYOK key upgrades to the visitor's provider.
   Employer `search_jobs` parses plain-language requests, so the mock
   router's deterministic tool calls return grounded, filtered results.
4. The seeker hub also offers a guided scripted demo that performs the same
   discovery protocol (consent → manifest → exact match → definition →
   public job feed) with deterministic matching — no model required.

Phase 2 (2026-12-03) browser-verified the full flow on a Pages-identical
subpath: assistant boot on all four sites, mock-router chat completing the
cross-site search with grounded employer results, the guided demo through
comparison and draft, and a mobile layout pass with no horizontal overflow.

## Build and test

```shell
node tools/gen_employers.mjs                    # regenerate employer sites from tools/employer-data.mjs
node tools/build_profiles.mjs --profile prod    # GitHub Pages URLs
node tools/build_profiles.mjs --profile local   # localhost:8080-8083 URLs
node tests/jobmesh.test.mjs                     # end-to-end local test (needs a local build)
```

Serve locally with the agentify-website skill's server (adds CORS headers),
one port per site: seeker 8080, employers 8081–8083.

```shell
node <skill>/scripts/serve_site.mjs seeker --port 8080
```

## Deployment

Static hosting on GitHub Pages (one repo, four subpath agent sites; Pages
serves `Access-Control-Allow-Origin: *` for public artifacts). Peer network
URLs follow the spec convention: the final path component is the network
name, the preceding path is the site base that serves `agent-manifest.json`.

## Screenshots

Submission screenshots live in `screenshots/`:

- `seeker-demo-results.png` — guided cross-site demo: ranked matches with
  scores, salary bands, matching skills and gaps
- `seeker-comparison.png` — side-by-side comparison with a recommendation
- `seeker-draft.png` — generated application draft, confirmed before submit
- `seeker-agent-chat.png` — the agent network running in the browser on the
  keyless mock router (grounded employer results; BYOK upgrades reasoning)
- `employer-ops.png` / `employer-chat.png` — an employer agent site and its
  assistant
- `mobile-seeker.png` — seeker hub on a phone viewport
- `og.png` — social preview image (1200×630)

## Layout

- `index.html` — landing page; `favicon.svg` — site icon
- `seeker/` — seeker hub (UI, `match.js`, `app.js`, site actions, network)
- `employer-*/` — employer sites (generated; edit `tools/employer-data.mjs`)
- `screenshots/` — submission screenshots and the OG preview image
- `tools/` — employer generator, profile builder, demo data
- `tests/` — end-to-end local test
- `*/runtime/` — official nsDeploy-derived browser runtime (Apache-2.0,
  vendored from cognizant-ai-labs/agentic-web)

## License

JobMesh code: MIT (see LICENSE). The vendored browser runtime in each
site's `runtime/` folder is Apache-2.0 (see `runtime/LICENSE.txt`).
