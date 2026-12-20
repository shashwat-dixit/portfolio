export interface Post {
  title: string;
  href: string;
}

export interface Figure {
  num: string;
  title: string;
  line: string;
  where: string;
  post?: Post;
}

export interface SkillItem {
  name: string;
  /** Sprite symbol key: `#i-{icon}` in LogoSprite.astro. */
  icon: string;
}

export interface SkillGroup {
  name: string;
  items: SkillItem[];
}

export interface Social {
  name: string;
  url: string;
  /** Sprite symbol key, when the sprite has one. */
  icon?: string;
}

export interface Work {
  id: string;
  company: string;
  href: string;
  location: string;
  title: string;
  start: string;
  end?: string;
  startDate: string;
  endDate?: string;
  bullets: string[];
}

export interface Education {
  school: string;
  href: string;
  degree: string;
  start: string;
  end: string;
}

export interface ProjectLink {
  type: string;
  href: string;
}

export interface Project {
  title: string;
  href: string;
  dates: string;
  active: boolean;
  description: string;
  technologies: string[];
  links: ProjectLink[];
  image: string;
  video: string;
}

export interface Shipped {
  label: string;
  company: string;
  href: string;
  role: string;
  shipped: string[];
  moreLabel: string;
  moreHref: string;
}

export interface Fact {
  label: string;
  word: string;
  href?: string;
  line: string;
}

export interface ResumeData {
  name: string;
  location: string;
  description: string;
  summary: string;
  avatarUrl: string;
  hero: { greeting: string; name: string; lead: string; extra: string };
  now: {
    label: string;
    company: string;
    href: string;
    role: string;
    since: string;
    shippedLabel: string;
    shipped: string[];
    moreLabel: string;
    moreHref: string;
  };
  about: {
    location: Fact;
    before: Shipped;
    degree: Fact;
    research: Fact;
  };
  statement: string;
  figures: { heading: string; lead: string; items: Figure[] };
  writing: { heading: string; allLabel: string; allHref: string; emptyLine: string };
  skillGroups: SkillGroup[];
  footer: { heading: string; line: string; callLabel: string; callHref: string };
  contact: {
    email: string;
    social: { GitHub: Social; LinkedIn: Social; Twitter: Social; email: Social };
  };
  work: Work[];
  education: Education[];
  projects: Project[];
}

export const DATA: ResumeData = {
  name: "Shashwat Dixit",
  location: "Bengaluru, India",
  // The meta description, /llms.txt and /index.md read this line (approach doc D5).
  description:
    "Shashwat Dixit is a software engineer in Bengaluru who builds backends and payment systems at Interview Kickstart. Work, projects and notes from the backend.",
  summary:
    "I'm a software engineer at [Interview Kickstart](https://interviewkickstart.com) working on payments — gateway integrations, installment billing, and the flow that grants learners access after they pay. Previously at [Instahyre](https://instahyre.com) I built distributed systems, search infrastructure, and optimized backend performance. Before that I built event-driven pipelines and SSR frontends as a [full-stack contractor](/#work). I hold a degree in [Electrical & Electronics Engineering from NMIT Bengaluru](https://nmit.ac.in) and have authored [IEEE research papers on Quantum Computing](https://scholar.google.com/citations?user=q3MbjLQAAAAJ&hl=en). I like working across the stack — from Redis locking to Elasticsearch query parsers to Next.js SPAs.",
  avatarUrl: "/avatar.jpg",
  hero: {
    greeting: "Hi, I’m",
    name: "Shashwat.",
    lead: "Software engineer building performant backends and full‑stack applications.",
    extra: "I work with high agency, turn work around fast and communicate clearly.",
  },
  now: {
    label: "Now",
    company: "Interview Kickstart",
    href: "https://interviewkickstart.com",
    role: "SDE-1, since June 2026",
    since: "2026-06",
    shippedLabel: "Recently shipped",
    shipped: [
      "Released the new checkout behind a server-side kill switch, and it now takes 97% of payment intents",
      "Traced a daylight-saving bug that dropped ~90% of email opens and clicks from BigQuery, and fixed the pipeline",
      "Built webhook dedup and server-side PayPal capture; a teammate’s checkout built on it collected $124,575 in week one",
      "Fixed an ACH webhook race that had hit 30+ payments, and ACH payments stuck over 7 days fell from 5 to 1",
      "Built a partner lead API and cut lead delivery from 400 seconds to about 4",
    ],
    moreLabel: "Everything I shipped there",
    moreHref: "#work-ik",
  },
  about: {
    location: { label: "Based in", word: "Bengaluru", line: "India" },
    before: {
      label: "Before",
      company: "Instahyre",
      href: "https://instahyre.com",
      role: "SDE-1, December 2024 to May 2026",
      shipped: [
        "Cut p75 API latency from 600ms to 120ms by profiling slow PostgreSQL queries",
        "Stopped double-booking under concurrent traffic with Redis distributed locks",
        "Built a boolean query parser for Elasticsearch that made matches 20% more relevant",
        "Cut regression bugs by 30% by splitting a monolith into modules that can be changed on their own",
      ],
      moreLabel: "Everything I shipped there",
      moreHref: "#work-instahyre",
    },
    degree: {
      label: "Degree",
      word: "NMIT",
      href: "https://nmit.ac.in",
      line: "Bachelor of Engineering in Electrical & Electronics Engineering, Nitte Meenakshi Institute of Technology, Bengaluru. 2020 to 2024.",
    },
    research: {
      label: "Research",
      word: "IEEE",
      href: "https://scholar.google.com/citations?user=q3MbjLQAAAAJ&hl=en",
      line: "Authored research papers on quantum computing.",
    },
  },
  statement: "I care about systems that scale and developer experience that doesn’t suck.",
  figures: {
    heading: "Four numbers I moved",
    lead: "All four from my work at Interview Kickstart.",
    items: [
      {
        num: "97%",
        title: "Payment intents on the new checkout",
        line: "Released the payments revamp behind a server-side kill switch, with the old checkout as the fallback.",
        where: "Production, over 14 days",
      },
      {
        num: "19k",
        title: "Expected errors a month taken out of Sentry",
        line: "Moved conditions the code already handles to logs, so the alerts show real failures.",
        where: "Sentry, the 30 days before the fix",
      },
      {
        num: "~4s",
        title: "Partner lead delivery, down from 400s",
        line: "Each profile step now waits until its contact step is delivered, instead of retrying after 400 seconds.",
        where: "Production",
      },
      {
        num: "7ms",
        title: "Agreement text rewrite, down from 3.1s",
        line: "Replaced a scan that was quadratic in tag length with one pass and a binary search.",
        where: "QA, a 32 KB embedded image",
      },
    ],
  },
  writing: {
    heading: "Latest posts from the backend",
    allLabel: "All posts",
    allHref: "/blog",
    emptyLine: "The posts are on the blog.",
  },
  skillGroups: [
    {
      name: "Languages",
      items: [
        { name: "Python", icon: "python" },
        { name: "Go", icon: "go" },
        { name: "C++", icon: "cpp" },
        { name: "JavaScript", icon: "js" },
        { name: "TypeScript", icon: "ts" },
        { name: "SQL", icon: "sql" },
      ],
    },
    {
      name: "Frameworks and runtimes",
      items: [
        { name: "Django", icon: "django" },
        { name: "Node.js", icon: "node" },
        { name: "Bun", icon: "bun" },
        { name: "React", icon: "react" },
        { name: "Next.js", icon: "next" },
        { name: "Playwright", icon: "playwright" },
      ],
    },
    {
      name: "Data and search",
      items: [
        { name: "PostgreSQL", icon: "postgres" },
        { name: "MySQL", icon: "mysql" },
        { name: "Redis", icon: "redis" },
        { name: "Cassandra", icon: "cassandra" },
        { name: "Elasticsearch", icon: "elastic" },
        { name: "BigQuery", icon: "bigquery" },
        { name: "Pinecone", icon: "vector" },
        { name: "mem0", icon: "memory" },
      ],
    },
    {
      name: "Infrastructure",
      items: [
        { name: "Kafka", icon: "kafka" },
        { name: "RabbitMQ", icon: "rabbitmq" },
        { name: "AWS", icon: "aws" },
        { name: "GCP", icon: "gcp" },
        { name: "Docker", icon: "docker" },
        { name: "Kubernetes", icon: "k8s" },
        { name: "Git", icon: "git" },
      ],
    },
    {
      name: "Payments",
      items: [
        { name: "Stripe", icon: "stripe" },
        { name: "Razorpay", icon: "razorpay" },
        { name: "Klarna", icon: "klarna" },
        { name: "Affirm", icon: "card" },
        { name: "PayPal", icon: "paypal" },
      ],
    },
    {
      name: "AI and LLMs",
      items: [
        { name: "Claude Code", icon: "claude" },
        { name: "Codex", icon: "openai" },
        { name: "Kimi Code", icon: "kimi" },
        { name: "LangChain", icon: "langchain" },
        { name: "Langfuse", icon: "trace" },
        { name: "RAG", icon: "rag" },
        { name: "n8n", icon: "n8n" },
      ],
    },
  ],
  footer: {
    heading: "Have something in mind?",
    line: "Shoot me an email, connect on LinkedIn, or book a quick call.",
    callLabel: "Book a call",
    callHref: "https://cal.com/shashwatdixit/meeting",
  },
  contact: {
    email: "shashwatmain@gmail.com",
    social: {
      GitHub: {
        name: "GitHub",
        url: "https://github.com/shashwat-dixit",
        icon: "github",
      },
      LinkedIn: {
        name: "LinkedIn",
        url: "https://linkedin.com/in/dixitshashwat",
        icon: "linkedin",
      },
      Twitter: {
        name: "X",
        url: "https://x.com/shashwatmain",
        icon: "x",
      },
      email: {
        name: "Send Email",
        url: "mailto:shashwatmain@gmail.com",
      },
    },
  },

  work: [
    {
      id: "work-ik",
      company: "Interview Kickstart",
      href: "https://interviewkickstart.com",
      location: "Bengaluru, India",
      title: "SDE-1",
      start: "June 2026",
      end: undefined,
      startDate: "2026-06",
      endDate: undefined,
      bullets: [
        "Led the payments revamp to 97% of payment traffic (5,028 of 5,165 intents in 14 days), behind a server-side kill switch that fails safe to the legacy checkout",
        "Designed combination payments (one bill, 2–3 methods) with a state-machine orchestrator and card holds; its exactly-once webhooks powered $124K across 21 deals in week one",
        "Fixed a daylight-saving bug that mis-timestamped 1.09M rows and dropped 90% of email opens in a 139M-row BigQuery pipeline, with UTC-only windows and fail-closed validation",
        "Built a partner lead-ingestion API with idempotent request IDs, and cut lead delivery from 400s to 4s by sequencing dependent events instead of retrying them",
        "Cut agreement text processing from 3.1s to 7ms (minutes to 0.14s at 1 MB) by replacing a quadratic regex scan with one pass and a binary search",
      ],
    },
    {
      id: "work-instahyre",
      company: "Instahyre",
      href: "https://instahyre.com",
      location: "Bengaluru, India",
      title: "SDE-1",
      start: "December 2024",
      end: "May 2026",
      startDate: "2024-12",
      endDate: "2026-05",
      bullets: [
        "Designed Redis-based distributed locking (SETNX + TTL) to eliminate double-booking under concurrent traffic",
        "Reduced API latency by 80% (p75: 600ms to 120ms) by profiling slow PostgreSQL queries and optimizing payloads",
        "Built a stack-based boolean query parser (AND/OR/NOT) for Elasticsearch, improving matching relevance by 20%",
        "Reduced regression bugs by 30% by decomposing a monolith into independently maintainable modules",
      ],
    },
    {
      id: "work-freelance",
      company: "Freelance Work",
      href: "https://upwork.com",
      location: "Remote",
      title: "Full-stack developer",
      start: "May 2024",
      end: "August 2024",
      startDate: "2024-05",
      endDate: "2024-08",
      bullets: [
        "Designed an event-driven pipeline using Kafka for asynchronous order processing across thousands of daily events",
        "Implemented idempotent webhook-based payment confirmation, reducing duplicate order processing by 95%",
        "Improved Core Web Vitals by 35% with a Next.js SSR architecture optimized for first-contentful paint and reduced JS bundle size",
      ],
    },
  ],
  education: [
    {
      school: "Nitte Meenakshi Institute of Technology, Bengaluru",
      href: "https://nmit.ac.in",
      degree: "Bachelor of Engineering in Electrical & Electronics Engineering",
      start: "2020",
      end: "2024",
    },
  ],
  projects: [
    {
      title: "Jamin",
      href: "https://jamin.shashwatdixit.com",
      dates: "2024",
      active: true,
      description:
        "Full-stack AI chat platform integrating multiple LLMs (GPT, Claude, Cohere) via LangChain, with RAG-powered PDF Q&A, YouTube summarization and Stable Diffusion image generation.",
      technologies: [
        "React",
        "Node.js",
        "LangChain",
        "PostgreSQL",
        "Drizzle",
        "OpenAI",
        "Stable Diffusion",
      ],
      links: [
        {
          type: "Source",
          href: "https://github.com/shashwat-dixit/jamin",
        },
      ],
      image: "",
      video: "",
    },
    {
      title: "Zort",
      href: "https://zort.shashwatdixit.com",
      dates: "2026",
      active: true,
      description:
        "Shared diagram board for system design interviews and teaching. Boards sync live through Yjs and Hocuspocus, a new board needs no account, and sign-in uses Amazon Cognito.",
      technologies: [
        "React",
        "React Flow",
        "Yjs",
        "Hocuspocus",
        "SQLite",
        "Amazon Cognito",
        "Docker",
        "GitHub Actions",
      ],
      links: [
        {
          type: "Source",
          href: "https://github.com/shashwat-dixit/zort",
        },
      ],
      image: "",
      video: "",
    },
    {
      title: "Phabric",
      href: "https://phabric.shashwatdixit.com",
      dates: "2024",
      active: true,
      description:
        "Phabric is Vercel but with websocket support.",
      technologies: [
        "Next.js",
        "Socket.IO",
        "Zustand",
        "Docker",
        "GitHub Actions",
      ],
      links: [],
      image: "",
      video: "",
    },
    {
      title: "Code Compete",
      href: "https://codecompete.shashwatdixit.com",
      dates: "2024",
      active: true,
      description:
        "A platform for competitive programming problems, built with Next.js and Tailwind CSS.",
      technologies: [
        "Next.js",
        "Socket.IO",
        "Zustand",
        "Docker",
        "GitHub Actions",
      ],
      links: [
        {
          type: "Source",
          href: "https://github.com/shashwat-dixit/code-compete",
        },
      ],
      image: "",
      video: "",
    },
  ],
};
