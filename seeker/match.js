// JobMesh seeker matching logic: request parsing, filtering, scoring,
// comparison and application drafting. Pure functions shared by the page,
// the site actions, and the Node tests.

export const USD_RATE = 7.2;

export const SKILL_VOCAB = [
  "Linux", "Docker", "Kubernetes", "Python", "MySQL", "Oracle", "SQL", "SQL Server",
  "RAG", "LLM", "Agents", "Dify", "APIs", "Monitoring", "CI/CD", "Go", "Terraform",
  "Implementation", "Support", "Healthcare IT", "Prompting", "Networking", "Nginx",
  "Shell", "Backup", "Vector Search", "Knowledge Base", "Troubleshooting", "Training",
];

const CITIES = ["Leshan", "Chengdu", "Remote"];

export function salaryText(job) {
  const usd = (k) => Math.round((k * 1000) / USD_RATE / 10) * 10;
  return `¥${job.salaryMinK}K–${job.salaryMaxK}K/mo (about $${usd(job.salaryMinK)}–$${usd(job.salaryMaxK)})`;
}

/** Parse a plain-language request into {city, minSalaryK, skills}. */
export function parseRequest(text) {
  const t = String(text || "");
  const out = {};
  for (const city of CITIES) {
    if (new RegExp(city, "i").test(t)) out.city = city;
  }
  const salary = t.match(/(\d+(?:\.\d+)?)\s*[kK]\b/) || t.match(/¥\s*(\d{4,6})/) || t.match(/(\d{4,6})\s*(?:CNY|yuan|rmb)/i);
  if (salary) {
    const n = Number(salary[1]);
    out.minSalaryK = n >= 1000 ? Math.round(n / 1000) : n;
  }
  const skills = SKILL_VOCAB.filter((s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(t));
  if (skills.length) out.skills = skills;
  return out;
}

/** Merge a saved profile with an ad-hoc request into effective filters. */
export function effectiveFilters(profile = {}, request = "") {
  const parsed = parseRequest(request);
  return {
    city: parsed.city || profile.city || null,
    minSalaryK: parsed.minSalaryK ?? profile.minSalaryK ?? null,
    skills: parsed.skills?.length ? parsed.skills : profile.skills || [],
  };
}

export function filterJobs(jobs, filters) {
  return jobs.filter((job) => {
    if (filters.city && job.city.toLowerCase() !== String(filters.city).toLowerCase()) return false;
    if (filters.minSalaryK != null && job.salaryMaxK < Number(filters.minSalaryK)) return false;
    if (filters.skills?.length && !job.skills.some((s) => filters.skills.some((w) => s.toLowerCase() === String(w).toLowerCase()))) return false;
    return true;
  });
}

/**
 * Score a job against the seeker profile (0–100) with human-readable reasons.
 * Salary fit 40, skill overlap 40, city 10, experience fit 10.
 */
export function scoreJob(profile = {}, job) {
  const reasons = [];
  let score = 0;
  const wanted = profile.minSalaryK != null ? Number(profile.minSalaryK) : null;
  if (wanted == null) {
    score += 25;
  } else if (job.salaryMinK >= wanted) {
    score += 40;
    reasons.push(`Salary band starts at your ¥${wanted}K floor`);
  } else if (job.salaryMaxK >= wanted) {
    score += 28;
    reasons.push(`Salary band reaches your ¥${wanted}K floor`);
  } else {
    reasons.push(`Salary band is below your ¥${wanted}K floor`);
  }
  const mine = (profile.skills || []).map((s) => String(s).toLowerCase());
  const overlap = job.skills.filter((s) => mine.includes(s.toLowerCase()));
  if (job.skills.length) score += Math.round((overlap.length / job.skills.length) * 40);
  if (overlap.length) reasons.push(`Matches your skills: ${overlap.join(", ")}`);
  const missing = job.skills.filter((s) => !mine.includes(s.toLowerCase()));
  if (missing.length && mine.length) reasons.push(`Gaps to address: ${missing.join(", ")}`);
  if (profile.city && job.city.toLowerCase() === String(profile.city).toLowerCase()) {
    score += 10;
    reasons.push(`In your target city (${job.city})`);
  }
  const years = profile.experienceYears != null ? Number(profile.experienceYears) : null;
  if (years != null) {
    if (years >= job.experienceYears) {
      score += 10;
      reasons.push(`Your ${years} years meet the ${job.experienceYears}+ requirement`);
    } else {
      reasons.push(`Asks ${job.experienceYears}+ years; you listed ${years}`);
    }
  } else {
    score += 5;
  }
  return { score: Math.min(100, score), reasons, overlap, missing };
}

export function rankJobs(profile, jobs) {
  return jobs
    .map((job) => ({ ...job, salary: salaryText(job), match: scoreJob(profile, job) }))
    .sort((a, b) => b.match.score - a.match.score || b.salaryMaxK - a.salaryMaxK);
}

/** Build comparison rows for up to three jobs. */
export function compareJobs(profile, jobs) {
  const picked = jobs.slice(0, 3);
  const rows = [
    ["Role", ...picked.map((j) => j.title)],
    ["Employer", ...picked.map((j) => j.employer || "—")],
    ["City", ...picked.map((j) => j.city)],
    ["Salary", ...picked.map((j) => salaryText(j))],
    ["Match score", ...picked.map((j) => `${scoreJob(profile, j).score}/100`)],
    ["Your matching skills", ...picked.map((j) => scoreJob(profile, j).overlap.join(", ") || "—")],
    ["Skill gaps", ...picked.map((j) => scoreJob(profile, j).missing.join(", ") || "None")],
    ["Experience asked", ...picked.map((j) => `${j.experienceYears}+ years`)],
    ["Type", ...picked.map((j) => j.type)],
    ["Posted", ...picked.map((j) => j.posted)],
  ];
  const best = picked.length ? rankJobs(profile, picked)[0] : null;
  return {
    ok: true,
    columns: ["", ...picked.map((j) => j.title)],
    rows,
    recommendation: best
      ? `Best overall fit: ${best.title} at ${best.employer || "the employer"} (${best.match.score}/100, ${salaryText(best)}). ${best.match.reasons[0] || ""}`.trim()
      : "Select at least one job to compare.",
  };
}

/** Draft an application cover note from the profile and one job. */
export function draftApplication(profile = {}, job) {
  const m = scoreJob(profile, job);
  const name = profile.name || "Alex Demo";
  const roleLine = profile.targetRole ? `I am applying for the ${job.title} role, which aligns with my goal of working as a ${profile.targetRole}.` : `I am applying for the ${job.title} role.`;
  const skillLine = m.overlap.length
    ? `My experience covers ${m.overlap.join(", ")}, which your posting asks for.`
    : `I am eager to grow into the skills your posting emphasizes (${job.skills.slice(0, 3).join(", ")}).`;
  const expLine = profile.experienceYears != null
    ? `I bring ${profile.experienceYears} years of relevant experience${profile.summary ? `: ${profile.summary}` : "."}`
    : (profile.summary ? `About me: ${profile.summary}` : "");
  const cityLine = profile.city ? `I am based in ${profile.city} and available to start promptly.` : "I am available to start promptly.";
  const text = [
    `Dear ${job.employer ? job.employer.replace(/ \(demo\)$/, "") : "Hiring"} team,`,
    "",
    roleLine,
    skillLine,
    expLine,
    cityLine,
    "",
    "Thank you for your consideration. I would welcome the chance to discuss how I can contribute.",
    "",
    `Best regards,\n${name}${profile.email ? `\n${profile.email}` : ""}`,
  ].filter((line, i, arr) => line !== "" || arr[i - 1] !== "").join("\n");
  return { ok: true, jobId: job.id, jobTitle: job.title, employer: job.employer || null, matchScore: m.score, draft: text };
}
