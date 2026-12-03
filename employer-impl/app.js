// Employer C — HealthIT Systems (demo) page logic. The manual UI and the agent's website_* tools call
// the same App.page methods, so both share one set of rules.
import { EMPLOYER, JOBS, searchJobs, getJob, siteState, salaryText } from "./jobs.js";

const state = {
  version: 1,
  applications: [], // demo applications recorded in this browser tab only
  selectedJobId: null,
};

export class App {
  static page = {
    catalogIds() {
      return JOBS.map((j) => j.id);
    },
    getState() {
      return { ...siteState(), version: state.version, applications: state.applications, selectedJobId: state.selectedJobId };
    },
    search(args) {
      return searchJobs(args || {});
    },
    getJob(id) {
      return getJob(id);
    },
    /** Read-only check run before apply(): validates input and the state version. */
    checkApply(args = {}) {
      const found = getJob(args.jobId);
      if (!found.ok) return { ok: false, reason: found.reason, field: "jobId" };
      if (!args.name || String(args.name).trim().length < 2) return { ok: false, reason: "Please give the applicant name.", field: "name" };
      if (!args.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(args.email)) return { ok: false, reason: "Please give a valid applicant email.", field: "email" };
      if (args.expectedVersion != null && args.expectedVersion !== state.version) {
        return { ok: false, reason: "The page changed since this application was prepared. Please review the job again.", field: "expectedVersion" };
      }
      if (state.applications.some((a) => a.jobId === args.jobId && a.email === args.email)) {
        return { ok: false, reason: "This email already applied to this job in this demo session.", field: "email" };
      }
      return { ok: true, job: found.job, version: state.version };
    },
    /** Irreversible demo write: records an application in this tab. */
    apply(args = {}) {
      const check = App.page.checkApply(args);
      if (!check.ok) return check;
      const record = {
        id: "APP-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
        jobId: args.jobId,
        jobTitle: check.job.title,
        employer: EMPLOYER.brand,
        name: String(args.name).trim(),
        email: String(args.email).trim(),
        coverNote: String(args.coverNote || "").slice(0, 2000),
        submittedAt: new Date().toISOString(),
        demo: true,
      };
      state.applications.push(record);
      state.version += 1;
      renderApplications();
      return { ok: true, application: record, version: state.version, note: "Demo application recorded in this browser tab only. No data left the browser." };
    },
  };
}

// ---------- Page rendering (manual UI) ----------
const $ = (sel) => document.querySelector(sel);

function jobCard(job) {
  return `<article class="job-card" data-job-id="${job.id}">
    <div class="job-card-head"><h3>${job.title}</h3><span class="salary">${salaryText(job)}</span></div>
    <p class="meta">${job.city} · ${job.type} · ${job.experienceYears}+ yrs · Posted ${job.posted}</p>
    <p>${job.summary}</p>
    <p class="skills">${job.skills.map((s) => `<span class="chip">${s}</span>`).join(" ")}</p>
    <button type="button" class="btn ghost" data-view="${job.id}">View details</button>
  </article>`;
}

function renderJobs(list) {
  $("#job-list").innerHTML = list.length ? list.map(jobCard).join("") : '<p class="empty">No jobs match these filters. Try widening the salary or city.</p>';
  $("#job-count").textContent = list.length + " open role" + (list.length === 1 ? "" : "s");
  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => showJob(b.dataset.view)));
}

function showJob(id) {
  const found = getJob(id);
  if (!found.ok) return;
  state.selectedJobId = id;
  const j = found.job;
  $("#job-detail").innerHTML = `<h3>${j.title}</h3>
    <p class="meta">${EMPLOYER.brand} · ${j.city} · ${j.type} · ${j.experienceYears}+ years · Posted ${j.posted}</p>
    <p class="salary big">${j.salary}</p>
    <p>${j.summary}</p>
    <h4>Responsibilities</h4><ul>${j.responsibilities.map((r) => `<li>${r}</li>`).join("")}</ul>
    <h4>Requirements</h4><ul>${j.requirements.map((r) => `<li>${r}</li>`).join("")}</ul>
    <p class="skills">${j.skills.map((s) => `<span class="chip">${s}</span>`).join(" ")}</p>`;
  $("#apply-job").value = id;
  $("#job-detail").scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderApplications() {
  const box = $("#my-applications");
  if (!state.applications.length) {
    box.innerHTML = '<p class="empty">No demo applications yet in this tab.</p>';
    return;
  }
  box.innerHTML = state.applications.map((a) => `<div class="application"><strong>${a.jobTitle}</strong> — ${a.id}<br><span class="meta">${a.name} · ${a.email} · ${new Date(a.submittedAt).toLocaleString()}</span></div>`).join("");
}

function currentFilters() {
  const skills = $("#filter-skill").value.split(",").map((s) => s.trim()).filter(Boolean);
  return {
    city: $("#filter-city").value || undefined,
    minSalaryK: $("#filter-salary").value ? Number($("#filter-salary").value) : undefined,
    skills: skills.length ? skills : undefined,
  };
}

function init() {
  $("#employer-about").textContent = EMPLOYER.about;
  const cities = [...new Set(JOBS.map((j) => j.city))];
  $("#filter-city").innerHTML = '<option value="">All cities</option>' + cities.map((c) => `<option>${c}</option>`).join("");
  $("#apply-job").innerHTML = JOBS.map((j) => `<option value="${j.id}">${j.title} — ${j.city}</option>`).join("");
  renderJobs(JOBS);
  renderApplications();
  $("#filter-form").addEventListener("submit", (e) => {
    e.preventDefault();
    renderJobs(searchJobs(currentFilters()).jobs);
  });
  $("#filter-reset").addEventListener("click", () => {
    $("#filter-form").reset();
    renderJobs(JOBS);
  });
  $("#apply-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const args = {
      jobId: $("#apply-job").value,
      name: $("#apply-name").value,
      email: $("#apply-email").value,
      coverNote: $("#apply-note").value,
      expectedVersion: state.version,
    };
    const check = App.page.checkApply(args);
    const msg = $("#apply-message");
    if (!check.ok) {
      msg.textContent = check.reason;
      msg.className = "message error";
      return;
    }
    if (!confirm(`Submit this demo application for "${check.job.title}"? It is recorded in this browser tab only.`)) return;
    const result = App.page.apply(args);
    msg.textContent = result.ok ? `Application ${result.application.id} recorded (demo). ${result.note}` : result.reason;
    msg.className = "message " + (result.ok ? "ok" : "error");
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}
