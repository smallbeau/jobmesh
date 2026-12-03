// Employer B — AgentWorks (demo) — public job data and search logic (fictional demo data).
// Shared by the page (app.js), the site actions, and the cross-site bridge.
export const EMPLOYER = {
  "brand": "Employer B — AgentWorks (demo)",
  "shortName": "AgentWorks",
  "tagline": "AI agent and LLM application roles",
  "about": "A fictional AI-application company used for the JobMesh demo. It builds enterprise agent and knowledge-base products and hires agent engineers, RAG engineers and LLM operations staff.",
  "network": "ai_jobs"
};

export const USD_RATE = 7.2;

export const JOBS = [
  {
    "id": "ai-agent-chengdu",
    "title": "AI Agent Engineer",
    "city": "Chengdu",
    "salaryMinK": 15,
    "salaryMaxK": 25,
    "skills": [
      "Python",
      "LLM",
      "Agents",
      "RAG",
      "APIs"
    ],
    "experienceYears": 3,
    "type": "Full-time",
    "posted": "2026-12-01",
    "summary": "Design and ship multi-step AI agents for enterprise workflows, from prototype to production.",
    "responsibilities": [
      "Build agent workflows with tools and evaluations",
      "Integrate LLM APIs into customer products",
      "Measure quality with eval sets and traces"
    ],
    "requirements": [
      "3+ years software engineering",
      "Production LLM or agent experience",
      "Strong Python and API design"
    ]
  },
  {
    "id": "ai-rag-leshan",
    "title": "RAG Application Engineer",
    "city": "Leshan",
    "salaryMinK": 8,
    "salaryMaxK": 13,
    "skills": [
      "RAG",
      "Python",
      "Vector Search",
      "Dify",
      "Knowledge Base"
    ],
    "experienceYears": 2,
    "type": "Full-time",
    "posted": "2026-11-29",
    "summary": "Deliver enterprise knowledge-base assistants: ingestion, retrieval quality and customer rollout.",
    "responsibilities": [
      "Build document ingestion and retrieval pipelines",
      "Tune chunking, embeddings and reranking",
      "Support customer go-lives and training"
    ],
    "requirements": [
      "2+ years application engineering",
      "Hands-on RAG or Dify delivery",
      "Careful data-quality habits"
    ]
  },
  {
    "id": "ai-llmops-chengdu",
    "title": "LLM Operations Engineer",
    "city": "Chengdu",
    "salaryMinK": 12,
    "salaryMaxK": 18,
    "skills": [
      "LLM",
      "Docker",
      "Kubernetes",
      "Monitoring",
      "Python"
    ],
    "experienceYears": 3,
    "type": "Full-time",
    "posted": "2026-11-26",
    "summary": "Run LLM serving and agent infrastructure: latency, cost, reliability and safety guardrails.",
    "responsibilities": [
      "Operate model gateways and agent runtimes",
      "Track latency, cost and failure modes",
      "Automate evaluations and rollbacks"
    ],
    "requirements": [
      "3+ years operations or platform work",
      "Docker/Kubernetes in production",
      "Interest in LLM systems"
    ]
  },
  {
    "id": "ai-prompt-remote",
    "title": "Prompt Engineer",
    "city": "Remote",
    "salaryMinK": 8,
    "salaryMaxK": 12,
    "skills": [
      "Prompting",
      "LLM",
      "Evaluation",
      "Writing"
    ],
    "experienceYears": 2,
    "type": "Remote",
    "posted": "2026-11-24",
    "summary": "Craft and evaluate prompts and agent instructions for customer-facing assistants.",
    "responsibilities": [
      "Write and version agent instructions",
      "Build evaluation cases and rubrics",
      "Analyze failure transcripts"
    ],
    "requirements": [
      "2+ years with LLM products",
      "Excellent written English and Chinese",
      "Systematic evaluation mindset"
    ]
  },
  {
    "id": "ai-assistant-leshan",
    "title": "AI Product Assistant",
    "city": "Leshan",
    "salaryMinK": 5,
    "salaryMaxK": 7,
    "skills": [
      "AI Tools",
      "Documentation",
      "Testing",
      "Support"
    ],
    "experienceYears": 1,
    "type": "Full-time",
    "posted": "2026-11-21",
    "summary": "Help the product team test agent features, write guides and support pilot customers.",
    "responsibilities": [
      "Test new agent features and file clear bugs",
      "Write user guides and FAQs",
      "Join pilot-customer support calls"
    ],
    "requirements": [
      "1+ year in tech support or QA",
      "Daily user of AI tools",
      "Organized documentation habits"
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
