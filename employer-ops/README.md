# Employer A — CloudOps (demo)

Fictional demo employer site for the JobMesh prototype (Open Agentic Web Challenge). Publishes the `ops_jobs` agent network (front agent `ops_agent`) with public job reads shared cross-site through the action bridge. Applications are demo records kept in the visitor's browser tab.

Build: from the jobmesh root run `node tools/build_profiles.mjs --profile prod` (or `--profile local` for localhost testing). Serve locally with the agentify-website skill's `scripts/serve_site.mjs` on port 8081.
