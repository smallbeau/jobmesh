// Reads Employer C — HealthIT Systems (demo) shares with other agent sites through its action bridge.
// Everything here returns only what the public page shows (job listings), so
// callerOrigins is EVERY_SITE by the site owner's design. No writes are shared:
// applications happen on this site's own page with the visitor's confirmation.
import { searchJobs, getJob, siteState } from "../jobs.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register({
      name: "get_site_state",
      description: "Read this employer's public state: brand, about text, open-job count, cities, and a one-line summary of every open job with its id. Call it before answering about this employer.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => siteState(),
    });
    actions.register({
      name: "search_jobs",
      description: "Search this employer's open jobs. Pass the plain-language request in 'request' (city, salary and skills are parsed from it), or structured fields: city (Leshan, Chengdu or Remote), minSalaryK (minimum monthly salary in CNY thousands), skills (array). Returns full job records with salary text.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          request: { type: "string", description: "Plain-language job-search request." },
          city: { type: "string", enum: ["Leshan", "Chengdu", "Remote"] },
          minSalaryK: { type: "number", minimum: 0, maximum: 100 },
          skills: { type: "array", items: { type: "string" } },
        },
      },
      execute: (args) => searchJobs(args || {}),
    });
    actions.register({
      name: "get_job",
      description: "Read one job's full details by id from search_jobs.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id"],
        properties: { id: { type: "string", description: "Job id from search_jobs." } },
      },
      execute: (args) => getJob(args.id),
    });
  }
}

// The runtime's action loader imports a module-level registerActions export.
export function registerActions(actions) {
  return BridgeActions.registerActions(actions);
}

export { BridgeActions };
export default BridgeActions;
