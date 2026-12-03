# JobMesh seeker hub

The job-seeker's personal agent site. Publishes the `jobmesh_seeker` network
(front agent `seeker_agent`, plus `matcher` and `writer` specialists) and
calls the three employer networks after per-origin visitor consent.

Two run modes: a guided scripted demo (no key) that follows the spec §3.2
discovery protocol over the employers' public artifacts, and the official
browser runtime running the agent network — keyless on the browser mock
router by default, upgrading to the visitor's BYOK provider when a key is set.

Build from the jobmesh root: `node tools/build_profiles.mjs --profile prod`
(or `--profile local`). Serve locally on port 8080 with the agentify-website
skill's `scripts/serve_site.mjs`.
