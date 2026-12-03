// Registers Employer C — HealthIT Systems (demo)'s operations with the agent runtime.
// Only the names in agent-manifest.json "actions.agentTools" become model tools,
// called website_<name>. Every action wraps the same App.page methods the
// manual UI uses.
import { App } from "./app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getSiteStateAction());
    actions.register(SiteActions.searchJobsAction());
    actions.register(SiteActions.getJobAction());
    actions.register(SiteActions.applyAction());
  }

  static getSiteStateAction() {
    return {
      name: "get_site_state",
      description: "Read this employer's public state: brand, about text, open-job count, cities, a one-line summary of every open job with its id, and demo applications recorded in this tab. Call it before answering about this employer, and again in each turn that needs current ids.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    };
  }

  static searchJobsAction() {
    return {
      name: "search_jobs",
      description: "Search this employer's open jobs. Pass the visitor's plain-language request in 'request' (city, salary and skills are parsed from it), or structured fields: city (Leshan, Chengdu or Remote), minSalaryK (minimum monthly salary in CNY thousands, e.g. 8 for ¥8K), skills (array of skill names). A job matches when its salary band reaches the minimum, the city matches, and it shares at least one skill. Returns full job records with salary text. Call website_get_site_state first if you need job ids.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          request: { type: "string", description: "The visitor's job-search request in plain language, e.g. 'Linux operations jobs in Leshan paying at least 6K'." },
          city: { type: "string", enum: ["Leshan", "Chengdu", "Remote"], description: "City filter." },
          minSalaryK: { type: "number", minimum: 0, maximum: 100, description: "Minimum monthly salary in CNY thousands." },
          skills: { type: "array", items: { type: "string" }, description: "Skills the job should include (any one matches)." },
        },
      },
      execute: (args) => App.page.search(args || {}),
    };
  }

  static getJobAction() {
    return {
      name: "get_job",
      description: "Read one job's full details (responsibilities, requirements, salary) by id from website_search_jobs or website_get_site_state. Call it before describing a specific role or applying.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id"],
        properties: {
          id: { type: "string", enum: App.page.catalogIds(), description: "Job id from website_search_jobs." },
        },
      },
      execute: (args) => App.page.getJob(args.id),
    };
  }

  static applyAction() {
    return {
      name: "apply_to_job",
      description: "Submit a demo application for one job. This is irreversible in this demo session and the browser asks the visitor to confirm first. Call website_get_job and website_get_site_state first; pass expectedVersion from the latest get_site_state version. Returns the recorded application with its id, or ok false with a reason. The application is recorded in the visitor's browser tab only; nothing is sent to a server.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["jobId", "name", "email"],
        properties: {
          jobId: { type: "string", enum: App.page.catalogIds(), description: "Job id from website_search_jobs." },
          name: { type: "string", description: "Applicant name, as the visitor gave it." },
          email: { type: "string", description: "Applicant email, as the visitor gave it." },
          coverNote: { type: "string", description: "Optional short cover note drafted with the visitor." },
          expectedVersion: { type: "integer", description: "State version from the latest website_get_site_state." },
        },
      },
      execute: (args) => App.page.apply(args || {}),
    };
  }
}

// The runtime's action loader imports a module-level registerActions export.
export function registerActions(actions) {
  return SiteActions.registerActions(actions);
}

export { SiteActions };
export default SiteActions;
