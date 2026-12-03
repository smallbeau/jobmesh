// Employer A — CloudOps (demo) — public job data and search logic (fictional demo data).
// Shared by the page (app.js), the site actions, and the cross-site bridge.
export const EMPLOYER = {
  "brand": "Employer A — CloudOps (demo)",
  "shortName": "CloudOps",
  "tagline": "Cloud infrastructure and operations roles",
  "about": "A fictional cloud-operations company used for the JobMesh demo. It hires site reliability, Linux operations, Kubernetes platform, and database operations engineers in Leshan and Chengdu.",
  "network": "ops_jobs"
};

export const USD_RATE = 7.2;

export const JOBS = [
  {
    "id": "ops-sre-leshan",
    "title": "Site Reliability Engineer",
    "city": "Leshan",
    "salaryMinK": 8,
    "salaryMaxK": 12,
    "skills": [
      "Linux",
      "Docker",
      "Kubernetes",
      "Monitoring",
      "Python"
    ],
    "experienceYears": 3,
    "type": "Full-time",
    "posted": "2026-11-28",
    "summary": "Keep production services reliable: SLOs, incident response, capacity and automation.",
    "responsibilities": [
      "Own service reliability and on-call rotations",
      "Automate deploys and recovery with scripts and IaC",
      "Run post-incident reviews and error-budget tracking"
    ],
    "requirements": [
      "3+ years operating Linux production systems",
      "Hands-on Docker and Kubernetes",
      "Scripting in Python or Bash"
    ]
  },
  {
    "id": "ops-linux-leshan",
    "title": "Linux Operations Engineer",
    "city": "Leshan",
    "salaryMinK": 5,
    "salaryMaxK": 8,
    "skills": [
      "Linux",
      "MySQL",
      "Docker",
      "Nginx",
      "Shell"
    ],
    "experienceYears": 2,
    "type": "Full-time",
    "posted": "2026-11-25",
    "summary": "Day-to-day operations for customer systems: patching, backups, monitoring and troubleshooting.",
    "responsibilities": [
      "Operate Linux servers and MySQL databases",
      "Handle tickets, backups and routine maintenance",
      "Write runbooks for repeat issues"
    ],
    "requirements": [
      "2+ years Linux administration",
      "Familiar with MySQL and Nginx",
      "Clear written incident notes"
    ]
  },
  {
    "id": "ops-k8s-chengdu",
    "title": "Kubernetes Platform Engineer",
    "city": "Chengdu",
    "salaryMinK": 15,
    "salaryMaxK": 22,
    "skills": [
      "Kubernetes",
      "Go",
      "Docker",
      "CI/CD",
      "Terraform"
    ],
    "experienceYears": 4,
    "type": "Full-time",
    "posted": "2026-11-30",
    "summary": "Build the internal container platform used by product teams across the company.",
    "responsibilities": [
      "Design multi-cluster Kubernetes platform services",
      "Build golden-path CI/CD templates",
      "Improve platform observability and cost controls"
    ],
    "requirements": [
      "4+ years platform or SRE work",
      "Deep Kubernetes and Go experience",
      "Terraform in production"
    ]
  },
  {
    "id": "ops-support-leshan",
    "title": "IT Support Specialist",
    "city": "Leshan",
    "salaryMinK": 4,
    "salaryMaxK": 6,
    "skills": [
      "Windows",
      "Networking",
      "Linux",
      "Troubleshooting"
    ],
    "experienceYears": 1,
    "type": "Full-time",
    "posted": "2026-11-20",
    "summary": "First-line support for office and customer-site IT: devices, accounts and network basics.",
    "responsibilities": [
      "Resolve hardware, account and network tickets",
      "Image and maintain workstations",
      "Escalate with clear diagnostics"
    ],
    "requirements": [
      "1+ year IT support",
      "Basic networking and Linux",
      "Patient customer communication"
    ]
  },
  {
    "id": "ops-dba-chengdu",
    "title": "Database Operations Engineer",
    "city": "Chengdu",
    "salaryMinK": 10,
    "salaryMaxK": 15,
    "skills": [
      "MySQL",
      "Oracle",
      "Linux",
      "Backup",
      "SQL"
    ],
    "experienceYears": 3,
    "type": "Full-time",
    "posted": "2026-11-27",
    "summary": "Operate MySQL and Oracle fleets: availability, backups, performance and upgrades.",
    "responsibilities": [
      "Own backup, recovery and upgrade runbooks",
      "Tune slow queries with application teams",
      "Monitor replication and capacity"
    ],
    "requirements": [
      "3+ years database operations",
      "MySQL and Oracle in production",
      "Solid SQL and Linux skills"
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
