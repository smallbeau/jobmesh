// JobMesh seeker hub page logic.
//
// Two ways to run the cross-site flow from this page:
// 1. The guided demo below (scripted, no LLM key): consent per employer origin,
//    fetch the employer's agent-manifest.json, verify the exact network name,
//    fetch and validate its network definition, read its public job feed, then
//    filter, rank, compare, draft, and record a demo application only after
//    the visitor confirms. It follows the same discovery protocol the agent
//    runtime uses (spec §3.2), with deterministic matching instead of a model.
// 2. The assistant section: the official browser runtime runs the
//    jobmesh_seeker agent network, loading each employer's network into this
//    browser after consent. It defaults to the keyless browser mock router;
//    adding a BYOK key in AI model settings switches to a real model.
//
// The manual UI and the agent's website_* tools share App.page methods.
import { effectiveFilters, filterJobs, rankJobs, compareJobs, draftApplication, salaryText } from "./match.js";

const state = {
  version: 1,
  profile: {
    name: "Alex Demo",
    email: "alex@example.com",
    targetRole: "Operations Engineer",
    city: "Leshan",
    minSalaryK: 6,
    skills: ["Linux", "Docker", "MySQL", "RAG"],
    experienceYears: 5,
    summary: "operations and AI-application delivery for enterprise customers",
  },
  peers: [],
  consentedOrigins: new Set(),
  discovered: {}, // network -> {manifest, networkDef, jobs}
  results: [],
  compareIds: [],
  draft: null,
  submissions: [],
};

async function loadPeers() {
  const res = await fetch(new URL("peers.json", import.meta.url));
  if (!res.ok) throw new Error("peers.json could not be loaded");
  const data = await res.json();
  state.peers = data.peers;
  return data.peers;
}

/**
 * Spec §3.2 discovery for one peer network URL: derive the site base, fetch
 * agent-manifest.json, require an exact network-name match, fetch the network
 * definition, and validate its front agent before trusting anything else.
 */
export async function discoverPeer(peer, fetchImpl = fetch) {
  const url = new URL(peer.networkUrl);
  const networkName = url.pathname.split("/").filter(Boolean).pop();
  const base = new URL(url.pathname.slice(0, url.pathname.length - networkName.length), url.origin);
  const manifestRes = await fetchImpl(new URL("agent-manifest.json", base));
  if (!manifestRes.ok) throw new Error(`${peer.label}: manifest fetch failed (HTTP ${manifestRes.status})`);
  const manifest = await manifestRes.json();
  const entry = (manifest.networks || []).find((n) => n.name === networkName);
  if (!entry) throw new Error(`${peer.label}: manifest has no network named "${networkName}" (exact match required)`);
  const defRes = await fetchImpl(new URL(entry.hocon, base));
  if (!defRes.ok) throw new Error(`${peer.label}: network definition fetch failed (HTTP ${defRes.status})`);
  const networkDef = await defRes.json();
  const agents = (networkDef.tools || []).map((t) => t.name);
  if (!agents.includes(entry.front_man)) throw new Error(`${peer.label}: network definition has no front agent "${entry.front_man}"`);
  const jobsRes = await fetchImpl(new URL("jobs.json", base));
  if (!jobsRes.ok) throw new Error(`${peer.label}: public job feed fetch failed (HTTP ${jobsRes.status})`);
  const feed = await jobsRes.json();
  return {
    label: peer.label,
    origin: base.origin,
    base: base.href,
    network: networkName,
    frontMan: entry.front_man,
    brand: manifest.brand,
    agents,
    jobs: (feed.jobs || []).map((j) => ({ ...j, employer: peer.label || manifest.brand, network: networkName, employerBase: base.href })),
  };
}

export class App {
  static page = {
    getState() {
      return {
        ok: true,
        profile: state.profile,
        version: state.version,
        peers: state.peers.map((p) => ({ label: p.label, networkUrl: p.networkUrl })),
        discoveredNetworks: Object.keys(state.discovered),
        resultCount: state.results.length,
        submissions: state.submissions,
        demoNotice: "JobMesh is a prototype with fictional demo employers. Demo submissions are recorded in this browser tab only.",
      };
    },
    getProfile() {
      return {
        ok: true,
        profile: state.profile,
        version: state.version,
        employers: state.peers.map((p) => ({
          label: p.label,
          network: p.network,
          networkUrl: p.networkUrl,
          employerPage: new URL(p.networkUrl).href.replace(/\/[^/]+$/, "/"),
        })),
      };
    },
    setProfile(args = {}) {
      const next = { ...state.profile };
      for (const key of ["name", "email", "targetRole", "city", "summary"]) {
        if (args[key] != null) next[key] = String(args[key]).slice(0, 200);
      }
      if (args.minSalaryK != null) next.minSalaryK = Number(args.minSalaryK);
      if (args.experienceYears != null) next.experienceYears = Number(args.experienceYears);
      if (Array.isArray(args.skills)) next.skills = args.skills.map((s) => String(s).slice(0, 40)).slice(0, 20);
      if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) {
        return { ok: false, reason: "That email does not look valid.", field: "email" };
      }
      state.profile = next;
      state.version += 1;
      renderProfile();
      return { ok: true, profile: state.profile, version: state.version };
    },
    compare(args = {}) {
      const jobs = Array.isArray(args.jobs) && args.jobs.length
        ? args.jobs
        : state.results.filter((j) => (args.jobIds || state.compareIds).includes(j.id));
      if (!jobs.length) return { ok: false, reason: "No jobs to compare yet. Search the mesh first, then pass jobIds or jobs." };
      return compareJobs(state.profile, jobs);
    },
    draft(args = {}) {
      const job = args.job || state.results.find((j) => j.id === args.jobId);
      if (!job) return { ok: false, reason: "Unknown job. Search the mesh first and pass a jobId from the results.", field: "jobId" };
      const out = draftApplication(state.profile, job);
      state.draft = out;
      renderDraft();
      return out;
    },
    checkSubmit(args = {}) {
      const job = state.results.find((j) => j.id === args.jobId) || args.job;
      if (!job) return { ok: false, reason: "Unknown job. Search the mesh first.", field: "jobId" };
      if (args.expectedVersion != null && args.expectedVersion !== state.version) {
        return { ok: false, reason: "Your profile or results changed since this draft was prepared. Please review again.", field: "expectedVersion" };
      }
      if (state.submissions.some((s) => s.jobId === job.id)) {
        return { ok: false, reason: "You already recorded a demo submission for this job in this tab.", field: "jobId" };
      }
      return { ok: true, job, version: state.version };
    },
    /** Irreversible demo write: records a submission after visitor confirmation. */
    submit(args = {}) {
      const check = App.page.checkSubmit(args);
      if (!check.ok) return check;
      const job = check.job;
      const draft = state.draft?.jobId === job.id ? state.draft : draftApplication(state.profile, job);
      const record = {
        id: "JM-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
        jobId: job.id,
        jobTitle: job.title,
        employer: job.employer,
        network: job.network,
        employerApplyUrl: job.employerBase || null,
        draft: draft.draft,
        submittedAt: new Date().toISOString(),
        demo: true,
      };
      state.submissions.push(record);
      state.version += 1;
      renderSubmissions();
      return {
        ok: true,
        submission: record,
        version: state.version,
        note: "Demo submission recorded in this browser tab. Cross-site write transport is a spec extension, so to complete a real application the visitor confirms on the employer's own page (employerApplyUrl).",
      };
    },
  };
}

// ---------- Guided demo orchestration ----------
const $ = (sel) => document.querySelector(sel);

function logStep(text, kind = "info") {
  const li = document.createElement("li");
  li.className = "step " + kind;
  li.textContent = text;
  $("#demo-log").appendChild(li);
  li.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function askConsent(peer) {
  const origin = new URL(peer.networkUrl).origin;
  if (state.consentedOrigins.has(origin)) return Promise.resolve(true);
  return new Promise((resolve) => {
    const dlg = $("#consent-dialog");
    $("#consent-text").textContent =
      `JobMesh wants to contact ${peer.label} at ${origin} to load its published agent network and public job listings. Your profile stays in this browser; only the job search runs there. Allow this contact?`;
    dlg.showModal();
    const done = (ok) => {
      dlg.close();
      if (ok) state.consentedOrigins.add(origin);
      resolve(ok);
    };
    $("#consent-allow").onclick = () => done(true);
    $("#consent-decline").onclick = () => done(false);
  });
}

async function runDemo() {
  $("#demo-log").innerHTML = "";
  $("#demo-run").disabled = true;
  try {
    App.page.setProfile(readProfileForm());
    const request = $("#demo-request").value.trim();
    const filters = effectiveFilters(state.profile, request);
    logStep(`Searching the mesh for: ${request || "your saved profile"} — city ${filters.city || "any"}, salary floor ${filters.minSalaryK != null ? "¥" + filters.minSalaryK + "K" : "any"}, skills ${(filters.skills || []).join(", ") || "any"}.`);
    const peers = state.peers.length ? state.peers : await loadPeers();
    const all = [];
    for (const peer of peers) {
      const allowed = await askConsent(peer);
      if (!allowed) {
        logStep(`Skipped ${peer.label}: you declined contact with ${new URL(peer.networkUrl).origin}.`, "warn");
        continue;
      }
      logStep(`Contacting ${peer.label} (${peer.networkUrl})…`);
      try {
        const found = await discoverPeer(peer);
        state.discovered[found.network] = found;
        logStep(`Discovered network "${found.network}" (front agent ${found.frontMan}, ${found.agents.length} agent(s)) and ${found.jobs.length} public jobs.`, "ok");
        const matched = filterJobs(found.jobs, filters);
        logStep(`${peer.label}: ${matched.length} job(s) match your filters.`, matched.length ? "ok" : "info");
        all.push(...matched);
      } catch (error) {
        logStep(`${peer.label} unavailable: ${error.message}. Continuing with the other employers.`, "warn");
      }
    }
    state.results = rankJobs(state.profile, all);
    state.version += 1;
    renderResults();
    if (state.results.length) {
      const top = state.results[0];
      logStep(`Ranked ${state.results.length} matches across the mesh. Best fit: ${top.title} at ${top.employer} (${top.match.score}/100, ${salaryText(top)}). Select up to three to compare, or draft an application.`, "ok");
    } else {
      logStep("No matches across the mesh. Try lowering the salary floor or removing a skill.", "warn");
    }
  } finally {
    $("#demo-run").disabled = false;
  }
}

function renderResults() {
  const box = $("#results");
  if (!state.results.length) {
    box.innerHTML = '<p class="empty">No results yet. Run the guided demo or ask the assistant to search the mesh.</p>';
    $("#compare-box").innerHTML = "";
    return;
  }
  box.innerHTML = state.results.map((job) => `
    <article class="job-card">
      <div class="job-card-head"><h3>${job.title}</h3><span class="score">${job.match.score}/100</span></div>
      <p class="meta">${job.employer} · ${job.city} · ${job.type} · ${job.experienceYears}+ yrs</p>
      <p class="salary">${salaryText(job)}</p>
      <p>${job.summary}</p>
      <ul class="reasons">${job.match.reasons.map((r) => `<li>${r}</li>`).join("")}</ul>
      <p class="skills">${job.skills.map((s) => `<span class="chip">${s}</span>`).join(" ")}</p>
      <div class="card-actions">
        <label><input type="checkbox" data-compare="${job.id}" ${state.compareIds.includes(job.id) ? "checked" : ""}> Compare</label>
        <button type="button" class="btn ghost" data-draft="${job.id}">Draft application</button>
        <a class="btn ghost" href="${job.employerBase}" target="_blank" rel="noopener">Employer page</a>
      </div>
    </article>`).join("");
  box.querySelectorAll("[data-compare]").forEach((cb) => cb.addEventListener("change", () => {
    const id = cb.dataset.compare;
    if (cb.checked) {
      if (state.compareIds.length >= 3) { cb.checked = false; logStep("Compare holds at most three jobs.", "warn"); return; }
      state.compareIds.push(id);
    } else {
      state.compareIds = state.compareIds.filter((x) => x !== id);
    }
    renderCompare();
  }));
  box.querySelectorAll("[data-draft]").forEach((b) => b.addEventListener("click", () => {
    App.page.draft({ jobId: b.dataset.draft });
    $("#draft-box").scrollIntoView({ behavior: "smooth" });
  }));
  renderCompare();
}

function renderCompare() {
  const box = $("#compare-box");
  const picked = state.results.filter((j) => state.compareIds.includes(j.id));
  if (picked.length < 2) {
    box.innerHTML = picked.length ? '<p class="empty">Pick one more job to compare side by side.</p>' : "";
    return;
  }
  const cmp = compareJobs(state.profile, picked);
  box.innerHTML = `<h3>Side-by-side comparison</h3>
    <table class="compare"><thead><tr>${cmp.columns.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
    <tbody>${cmp.rows.map((r) => `<tr>${r.map((c, i) => i === 0 ? `<th>${c}</th>` : `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>
    <p class="recommendation">${cmp.recommendation}</p>`;
}

function renderDraft() {
  if (typeof document === "undefined") return;
  const box = $("#draft-box");
  if (!state.draft) {
    box.innerHTML = '<p class="empty">Draft an application from a result above. Nothing is submitted until you confirm.</p>';
    return;
  }
  const d = state.draft;
  box.innerHTML = `<h3>Application draft — ${d.jobTitle} (${d.employer || ""})</h3>
    <p class="meta">Match score ${d.matchScore}/100. Edit freely; submitting records a demo submission in this tab and links you to the employer's page to complete it there.</p>
    <textarea id="draft-text" rows="12">${d.draft}</textarea>
    <div class="card-actions"><button type="button" class="btn" id="draft-submit">Submit demo application</button></div>
    <p id="draft-message" class="message" role="status"></p>`;
  $("#draft-submit").addEventListener("click", () => {
    const job = state.results.find((j) => j.id === d.jobId);
    if (!confirm(`Submit this demo application for "${d.jobTitle}" at ${d.employer}? It is recorded in this browser tab only.`)) return;
    const result = App.page.submit({ jobId: d.jobId, expectedVersion: state.version });
    const msg = $("#draft-message");
    msg.textContent = result.ok ? `Submission ${result.submission.id} recorded. ${result.note}` : result.reason;
    msg.className = "message " + (result.ok ? "ok" : "error");
    if (result.ok && job?.employerBase) {
      msg.innerHTML += ` <a href="${job.employerBase}" target="_blank" rel="noopener">Open the employer page to complete it there</a>.`;
    }
  });
}

function renderSubmissions() {
  if (typeof document === "undefined") return;
  const box = $("#submissions");
  if (!state.submissions.length) {
    box.innerHTML = '<p class="empty">No demo submissions yet.</p>';
    return;
  }
  box.innerHTML = state.submissions.map((s) => `<div class="application"><strong>${s.jobTitle}</strong> — ${s.employer} · ${s.id}<br><span class="meta">${new Date(s.submittedAt).toLocaleString()} · demo record in this tab</span></div>`).join("");
}

function readProfileForm() {
  return {
    name: $("#profile-name").value,
    email: $("#profile-email").value,
    targetRole: $("#profile-role").value,
    city: $("#profile-city").value,
    minSalaryK: $("#profile-salary").value ? Number($("#profile-salary").value) : null,
    skills: $("#profile-skills").value.split(",").map((s) => s.trim()).filter(Boolean),
    experienceYears: $("#profile-years").value ? Number($("#profile-years").value) : null,
    summary: $("#profile-summary").value,
  };
}

function renderProfile() {
  if (typeof document === "undefined") return;
  const p = state.profile;
  const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v ?? ""; };
  set("#profile-name", p.name);
  set("#profile-email", p.email);
  set("#profile-role", p.targetRole);
  set("#profile-city", p.city);
  set("#profile-salary", p.minSalaryK);
  set("#profile-skills", (p.skills || []).join(", "));
  set("#profile-years", p.experienceYears);
  set("#profile-summary", p.summary);
}

async function init() {
  renderProfile();
  renderResults();
  renderDraft();
  renderSubmissions();
  try {
    const peers = await loadPeers();
    $("#peer-list").innerHTML = peers.map((p) => `<li><strong>${p.label}</strong> — <code>${p.networkUrl}</code></li>`).join("");
  } catch (error) {
    $("#peer-list").innerHTML = `<li class="empty">Peer list unavailable: ${error.message}</li>`;
  }
  $("#profile-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const r = App.page.setProfile(readProfileForm());
    $("#profile-message").textContent = r.ok ? "Profile saved in this tab." : r.reason;
    $("#profile-message").className = "message " + (r.ok ? "ok" : "error");
  });
  $("#demo-run").addEventListener("click", runDemo);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}
