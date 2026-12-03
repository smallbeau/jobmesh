// Registers the JobMesh seeker hub's operations with the agent runtime.
// Only the names in agent-manifest.json "actions.agentTools" become model
// tools, called website_<name>. Cross-site job discovery itself runs through
// the peer agent networks listed in the seeker network definition; these
// actions own the visitor's profile, comparison, drafting and submission.
import { App } from "./app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getProfileAction());
    actions.register(SiteActions.setProfileAction());
    actions.register(SiteActions.compareJobsAction());
    actions.register(SiteActions.draftApplicationAction());
    actions.register(SiteActions.submitApplicationAction());
  }

  static getProfileAction() {
    return {
      name: "get_profile",
      description: "Read the visitor's saved job-seeker profile (target role, city, salary floor in CNY thousands, skills, experience), the hub state version, and the employer sites with their page links. Call it at the start of a search so peer requests carry the visitor's real filters, use its employerPage links when naming an employer, and call it again before submitting to get the current version.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getProfile(),
    };
  }

  static setProfileAction() {
    return {
      name: "set_profile",
      description: "Save or update fields of the visitor's job-seeker profile on this page. Reversible: the visitor can edit the form any time. Call it only with values the visitor gave. Returns the saved profile and new version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string", description: "Visitor name." },
          email: { type: "string", description: "Visitor email." },
          targetRole: { type: "string", description: "Role the visitor wants, e.g. Operations Engineer." },
          city: { type: "string", enum: ["Leshan", "Chengdu", "Remote"], description: "Target city." },
          minSalaryK: { type: "number", minimum: 0, maximum: 100, description: "Minimum monthly salary in CNY thousands." },
          skills: { type: "array", items: { type: "string" }, description: "Visitor skills." },
          experienceYears: { type: "number", minimum: 0, maximum: 50, description: "Years of experience." },
          summary: { type: "string", description: "One-line experience summary for drafts." },
        },
      },
      execute: (args) => App.page.setProfile(args || {}),
    };
  }

  static compareJobsAction() {
    return {
      name: "compare_jobs",
      description: "Compare up to three jobs side by side against the visitor's profile: salary, match score, matching skills, gaps, experience asked. Pass 'jobs' with the full job records returned by employer networks (include employer, title, city, salaryMinK, salaryMaxK, skills, experienceYears, type, posted, id), or 'jobIds' from a guided-demo search on this page. Returns comparison rows and a recommendation.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          jobs: {
            type: "array",
            maxItems: 3,
            description: "Full job records from employer search results.",
            items: {
              type: "object",
              required: ["id", "title", "city", "salaryMinK", "salaryMaxK", "skills", "experienceYears", "type", "posted"],
              properties: {
                id: { type: "string" },
                title: { type: "string" },
                employer: { type: "string" },
                city: { type: "string" },
                salaryMinK: { type: "number" },
                salaryMaxK: { type: "number" },
                skills: { type: "array", items: { type: "string" } },
                experienceYears: { type: "number" },
                type: { type: "string" },
                posted: { type: "string" },
              },
            },
          },
          jobIds: { type: "array", items: { type: "string" }, description: "Job ids from this page's guided-demo results." },
        },
      },
      execute: (args) => App.page.compare(args || {}),
    };
  }

  static draftApplicationAction() {
    return {
      name: "draft_application",
      description: "Draft an application cover note for one job from the visitor's profile. Pass 'job' with the full job record from an employer search result, or 'jobId' from this page's guided-demo results. Returns the draft text and match score. Drafting submits nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          job: {
            type: "object",
            required: ["id", "title", "city", "salaryMinK", "salaryMaxK", "skills", "experienceYears", "type", "posted"],
            properties: {
              id: { type: "string" },
              title: { type: "string" },
              employer: { type: "string" },
              city: { type: "string" },
              salaryMinK: { type: "number" },
              salaryMaxK: { type: "number" },
              skills: { type: "array", items: { type: "string" } },
              experienceYears: { type: "number" },
              type: { type: "string" },
              posted: { type: "string" },
            },
          },
          jobId: { type: "string", description: "Job id from this page's guided-demo results." },
        },
      },
      execute: (args) => App.page.draft(args || {}),
    };
  }

  static submitApplicationAction() {
    return {
      name: "submit_application",
      description: "Record a demo application submission for one job. Irreversible in this demo session; the browser asks the visitor to confirm first. Call website_get_profile and website_draft_application first, pass the full 'job' record (or jobId from guided-demo results) and expectedVersion from the latest get_profile. Returns the submission record with its id and the employer's page URL, where the visitor completes the application on the employer's own site. Never claim success before this returns an id.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          job: {
            type: "object",
            required: ["id", "title", "city", "salaryMinK", "salaryMaxK", "skills", "experienceYears", "type", "posted"],
            properties: {
              id: { type: "string" },
              title: { type: "string" },
              employer: { type: "string" },
              network: { type: "string" },
              employerBase: { type: "string" },
              city: { type: "string" },
              salaryMinK: { type: "number" },
              salaryMaxK: { type: "number" },
              skills: { type: "array", items: { type: "string" } },
              experienceYears: { type: "number" },
              type: { type: "string" },
              posted: { type: "string" },
            },
          },
          jobId: { type: "string", description: "Job id from this page's guided-demo results." },
          expectedVersion: { type: "integer", description: "State version from the latest website_get_profile." },
        },
      },
      execute: (args) => App.page.submit(args || {}),
    };
  }
}

// The runtime's action loader imports a module-level registerActions export.
export function registerActions(actions) {
  return SiteActions.registerActions(actions);
}

export { SiteActions };
export default SiteActions;
