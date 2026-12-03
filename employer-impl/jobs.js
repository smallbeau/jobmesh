// Employer C — HealthIT Systems (demo) — public job data and search logic (fictional demo data).
// Shared by the page (app.js), the site actions, and the cross-site bridge.
export const EMPLOYER = {
  "brand": "Employer C — HealthIT Systems (demo)",
  "shortName": "HealthIT",
  "tagline": "Software implementation and delivery roles",
  "about": "A fictional healthcare-IT vendor used for the JobMesh demo. It implements hospital information systems and hires implementation, deployment and customer-success engineers.",
  "network": "impl_jobs"
};

export const USD_RATE = 7.2;

export const JOBS = [
  {
    "id": "impl-engineer-leshan",
    "title": "Software Implementation Engineer",
    "city": "Leshan",
    "salaryMinK": 6,
    "salaryMaxK": 9,
    "skills": [
      "SQL Server",
      "Linux",
      "Implementation",
      "Training",
      "Support"
    ],
    "experienceYears": 2,
    "type": "Full-time",
    "posted": "2026-11-28",
    "summary": "Implement hospital software on site: installation, data migration, training and go-live support.",
    "responsibilities": [
      "Install and configure systems at customer sites",
      "Migrate and validate customer data",
      "Train users and support go-live"
    ],
    "requirements": [
      "2+ years implementation or support",
      "SQL Server and Linux basics",
      "Willing to travel within Sichuan"
    ]
  },
  {
    "id": "impl-consultant-chengdu",
    "title": "Healthcare IT Implementation Consultant",
    "city": "Chengdu",
    "salaryMinK": 9,
    "salaryMaxK": 14,
    "skills": [
      "Healthcare IT",
      "Implementation",
      "SQL",
      "Project Delivery"
    ],
    "experienceYears": 4,
    "type": "Full-time",
    "posted": "2026-11-30",
    "summary": "Lead implementation projects for hospital clients: requirements, rollout plans and acceptance.",
    "responsibilities": [
      "Run requirements and rollout workshops",
      "Own project plans and acceptance testing",
      "Coordinate with product and support teams"
    ],
    "requirements": [
      "4+ years healthcare-IT delivery",
      "Strong SQL and process analysis",
      "Client-facing communication"
    ]
  },
  {
    "id": "impl-support-leshan",
    "title": "Technical Support Engineer",
    "city": "Leshan",
    "salaryMinK": 5,
    "salaryMaxK": 8,
    "skills": [
      "Support",
      "SQL",
      "Linux",
      "Troubleshooting"
    ],
    "experienceYears": 2,
    "type": "Full-time",
    "posted": "2026-11-23",
    "summary": "Second-line support for hospital systems: diagnose data and integration issues, keep SLAs.",
    "responsibilities": [
      "Diagnose application and data issues",
      "Write SQL fixes with review",
      "Document root causes for product"
    ],
    "requirements": [
      "2+ years technical support",
      "Confident SQL debugging",
      "Calm under incident pressure"
    ]
  },
  {
    "id": "impl-deploy-chengdu",
    "title": "Deployment Engineer",
    "city": "Chengdu",
    "salaryMinK": 8,
    "salaryMaxK": 12,
    "skills": [
      "Docker",
      "Linux",
      "CI/CD",
      "Oracle",
      "Scripting"
    ],
    "experienceYears": 3,
    "type": "Full-time",
    "posted": "2026-11-27",
    "summary": "Automate deployment of hospital systems across on-prem and cloud environments.",
    "responsibilities": [
      "Build deployment pipelines and installers",
      "Standardize environment checks",
      "Support release weekends"
    ],
    "requirements": [
      "3+ years deployment or ops work",
      "Docker and CI/CD experience",
      "Scripting in Bash or Python"
    ]
  },
  {
    "id": "impl-cs-remote",
    "title": "Customer Success Engineer",
    "city": "Remote",
    "salaryMinK": 7,
    "salaryMaxK": 10,
    "skills": [
      "Customer Success",
      "Healthcare IT",
      "Training",
      "APIs"
    ],
    "experienceYears": 2,
    "type": "Remote",
    "posted": "2026-11-22",
    "summary": "Help hospital customers adopt new modules: onboarding, training and health checks.",
    "responsibilities": [
      "Run onboarding and training sessions",
      "Track adoption and open issues",
      "Feed customer needs to product"
    ],
    "requirements": [
      "2+ years customer-facing tech roles",
      "Healthcare-IT familiarity",
      "Clear training delivery"
    ]
  }
];

const SKILL_VOCAB = ["Linux","Docker","Kubernetes","Python","MySQL","Oracle","SQL","SQL Server","RAG","LLM","Agents","Dify","APIs","Monitoring","CI/CD","Go","Terraform","Implementation","Support","Healthcare IT","Prompting","Networking","Nginx","Shell","Backup","Vector Search","Knowledge Base","Troubleshooting","Training"];
const CITIES = ["Leshan", "Chengdu", "Remote"];

/** Salary band in CNY K/month with an approximate USD hint. */
export function salaryText(job) {
  const usd = (k) => Math.round((k * 1000) / USD_RATE / 10) * 10;
  return `¥${job.salaryMinK}K–${job.salaryMaxK}K/mo (about $${usd(job.salaryMinK)}–$${usd(job.salaryMaxK)})`;
}

/**
 * Parse a plain-language job request into filters. The browser mock router passes
 * the visitor's request text as the "request" argument, so this parser is what
 * makes keyless mock mode return grounded results.
 */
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
  const skills = SKILL_VOCAB.filter((s) => new RegExp(s.replace(/[.*+?^$\{}()|[\]\\]/g, "\\$&"), "i").test(t));
  if (skills.length) out.skills = skills;
  return out;
}

/**
 * Search this employer's jobs. Structured fields win; missing fields are parsed
 * from the plain-language request. A job matches when its salary band reaches
 * the requested minimum, its city matches, and it shares at least one skill.
 */
export function searchJobs(args = {}) {
  const parsed = parseRequest(args.request || args.query || "");
  const city = args.city || parsed.city;
  const minSalaryK = args.minSalaryK ?? args.min_salary_k ?? parsed.minSalaryK;
  const skills = args.skills?.length ? args.skills : parsed.skills;
  const matches = JOBS.filter((job) => {
    if (city && job.city.toLowerCase() !== String(city).toLowerCase()) return false;
    if (minSalaryK != null && job.salaryMaxK < Number(minSalaryK)) return false;
    if (skills?.length && !job.skills.some((s) => skills.some((w) => s.toLowerCase() === String(w).toLowerCase()))) return false;
    return true;
  }).map((job) => ({ ...job, salary: salaryText(job), employer: EMPLOYER.brand, network: EMPLOYER.network }));
  return {
    ok: true,
    employer: EMPLOYER.brand,
    network: EMPLOYER.network,
    filters: { city: city || null, minSalaryK: minSalaryK ?? null, skills: skills || [] },
    count: matches.length,
    jobs: matches,
  };
}

export function getJob(id) {
  const job = JOBS.find((j) => j.id === id);
  if (!job) return { ok: false, reason: `No job with id "${id}" at ${EMPLOYER.brand}. Use website_search_jobs to list current ids.` };
  return { ok: true, employer: EMPLOYER.brand, network: EMPLOYER.network, job: { ...job, salary: salaryText(job) } };
}

export function siteState() {
  return {
    ok: true,
    employer: EMPLOYER.brand,
    tagline: EMPLOYER.tagline,
    about: EMPLOYER.about,
    network: EMPLOYER.network,
    jobCount: JOBS.length,
    cities: [...new Set(JOBS.map((j) => j.city))],
    jobs: JOBS.map((j) => ({ id: j.id, title: j.title, city: j.city, salary: salaryText(j), skills: j.skills })),
    demoNotice: "Fictional demo employer for the JobMesh prototype. Applications are recorded locally in the visitor's browser only.",
  };
}
