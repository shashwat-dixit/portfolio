import { Icons } from "@/components/icons";
import { House, Library } from "lucide-react";

export const DATA = {
  name: "Shashwat Dixit",
  location: "Bengaluru, India",
  description:
    "Software Engineer building performant backends and full-stack applications. I care about systems that scale and developer experience that doesn't suck.",
  summary:
    "I'm a software engineer at [Interview Kickstart](https://interviewkickstart.com) working on payments — gateway integrations, installment billing, and the flow that grants learners access after they pay. Previously at [Instahyre](https://instahyre.com) I built distributed systems, search infrastructure, and optimized backend performance. Before that I built event-driven pipelines and SSR frontends as a [full-stack contractor](/#work). I hold a degree in [Electrical & Electronics Engineering from NMIT Bengaluru](https://nmit.ac.in) and have authored [IEEE research papers on Quantum Computing](https://scholar.google.com/citations?user=q3MbjLQAAAAJ&hl=en). I like working across the stack — from Redis locking to Elasticsearch query parsers to Next.js SPAs.",
  avatarUrl: "/avatar.jpg",
  ogImage: "/og.png",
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
      "Fixed 5 payment-gateway defects that were pushing live transactions to a backup provider",
      "Rewrote the payment flow behind a feature flag, with old and new running side by side for instant rollback",
      "Learners get access the moment they pay, with a 30-day auto-revoke if payment never confirms",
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
    lead: "Where I wrote up how, the post is linked.",
    items: [
      {
        num: "80%",
        title: "p75 API latency, 600ms to 120ms",
        line: "Profiled slow PostgreSQL queries and optimized payloads.",
        where: "Instahyre",
        post: {
          title: "Optimizing Django ORM Queries",
          href: "/blog/django-orm-query-optimization",
        },
      },
      {
        num: "30%",
        title: "Fewer regression bugs",
        line: "Decomposed a monolith into independently maintainable modules.",
        where: "Instahyre",
        post: {
          title: "Decomposing A Django Monolith",
          href: "/blog/django-monolith-decomposition",
        },
      },
      {
        num: "95%",
        title: "Fewer duplicate orders",
        line: "Idempotent, webhook-based payment confirmation.",
        where: "Freelance",
      },
      {
        num: "~30%",
        title: "Less error-monitoring noise",
        line: "Filtered expected no-ops and added reference-ID logging.",
        where: "Interview Kickstart",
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
  navbar: [
    { href: "/", icon: House, label: "Home" },
    { href: "/blog", icon: Library, label: "Blog" },
  ],
  contact: {
    email: "shashwatmain@gmail.com",
    social: {
      GitHub: {
        name: "GitHub",
        url: "https://github.com/shashwat-dixit",
        icon: Icons.github,
        navbar: true,
      },
      LinkedIn: {
        name: "LinkedIn",
        url: "https://linkedin.com/in/dixitshashwat",
        icon: Icons.linkedin,
        navbar: true,
      },
      Twitter: {
        name: "X",
        url: "https://x.com/shashwatmain",
        icon: Icons.x,
        navbar: true,
      },
      email: {
        name: "Send Email",
        url: "mailto:shashwatmain@gmail.com",
        icon: Icons.email,
        navbar: true,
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
        "Fixed 5 payment-gateway defects against the live API format, stopping real transactions from silently falling back to a backup provider",
        "Fixed a double-counting bug in installment balance logic that was silently rejecting valid payments",
        "Shipped a feature-flagged payment-flow rewrite with old and new systems running side-by-side for instant rollback",
        "Cut learner activation delay by granting access on payment completion, with a 30-day auto-revoke if payment is never confirmed",
        "Cut error-monitoring noise by ~30% by filtering expected no-ops, and added reference-ID logging for faster debugging",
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
          icon: <Icons.github className="size-3" />,
        },
      ],
      image: "",
      video: "",
    },
    {
      title: "Zort",
      href: "https://zort.shashwatdixit.com",
      dates: "2024",
      active: true,
      description:
        "Real-time collaborative whiteboard supporting 100+ concurrent users, built with Next.js and Socket.IO.",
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
          href: "https://github.com/shashwat-dixit/zort",
          icon: <Icons.github className="size-3" />,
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
      links: [
        {
          type: "Source",
          href: "https://github.com/shashwat-dixit/zort",
          icon: <Icons.github className="size-3" />,
        },
      ],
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
          href: "https://github.com/shashwat-dixit/zort",
          icon: <Icons.github className="size-3" />,
        },
      ],
      image: "",
      video: "",
    },
  ],
} as const;
