# 🏢 Mudir OS: AI Business Operating System

![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js%2015-000000?logo=nextdotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20%2B%20pgvector-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis%20%2B%20Celery-DC382D?logo=redis&logoColor=white)
![n8n](https://img.shields.io/badge/n8n-headless%20runtime-EA4B71?logo=n8n&logoColor=white)
![LLMs](https://img.shields.io/badge/LLMs-Claude%20·%20OpenAI%20·%20Gemini-D97757)
![Status](https://img.shields.io/badge/status-delivered%20to%20a%20client-brightgreen)
![Source](https://img.shields.io/badge/source-private%20(commercial)-lightgrey)

**مدير (*mudīr*, "manager")**: one AI-powered system that runs the commercial side of a company: customer support, sales, marketing, automation, company knowledge and decision-making. It was built for Egyptian SMEs and mid-market companies, in Arabic (real RTL) and English.

### ▶️ [Open the interactive demo](https://ahmedashrafabdeltawab.github.io/mudir-os-ai-business-platform/)

> This repository is a **public showcase**. The product's source code is private because it is a commercial system delivered to clients. The interactive demo runs entirely in the browser with a synthetic company (fictional data). A live technical walkthrough of the full system is available on request.

---

## What a company gets

A company is created, connects its accounts, uploads its documents and sets its branding, and the platform goes live **without any per-customer code changes**.

| Area | What it does |
|---|---|
| **AI Assistant & Knowledge Base** | Company documents are indexed into PostgreSQL + **pgvector**. Answers are grounded in the company's own knowledge, with citations and no invented facts. |
| **Customer Support Center** | One inbox for conversations across channels (WhatsApp, Meta, email …), with AI-assisted replies. |
| **CRM** | Customers, leads, deals, pipelines, notes and activities. The pipeline advances from real conversation signals. |
| **Analytics & Executive Dashboard** | Daily, weekly and monthly performance, with AI-written briefings and recommendations backed by evidence. |
| **Marketing** | Campaign and ad performance, plus an ML-backed Meta Ads forecast with a rules-based policy audit. |
| **Automation Center** | **n8n runs headless** as the execution runtime and Mudir is the control plane. Workflows are configured, scheduled, tested and monitored from the dashboard. |
| **Integrations** | WhatsApp, Meta, Google, Microsoft and Shopify through OAuth, signed webhooks and a credential broker. A credential is entered once and every workflow that needs it is wired automatically. |
| **Settings & Security** | Company, team, roles and permissions, API keys and an activity log. |

## Architecture

```
 Next.js 15 (App Router) · React 19 · Tailwind · shadcn/ui · next-intl (ar/en, RTL)
                                   │  HTTPS · org-scoped JWT
 FastAPI routers (no business logic) ─► domain modules ─► engines ─► persistence
   modules: auth · organizations · users · settings · crm · knowledge · ai · support
            marketing · analytics · automation · integrations · webhooks
   engines: ai (provider-agnostic LLM router) · automation · integrations · marketing
            support · notifications · runtime · vendors
                                   │
 PostgreSQL 16 + pgvector (FORCE row-level security) · Redis 7 + Celery · S3-compatible storage
                                   │
                       n8n (headless execution runtime)
```

**Engineering decisions**

- **Modular monolith** with layer boundaries **enforced in CI** by `import-linter`: modules never import each other and talk through events and published contracts. Any layer can be extracted into a service later.
- **Multi-tenancy through PostgreSQL row-level security (FORCE RLS)** with a non-bypass application role, so tenant isolation is enforced by the database itself, not by application code.
- **Provider-agnostic AI layer** across Anthropic Claude, OpenAI and Gemini. Customers bring their own keys, with failover between providers.
- **Honest AI by design**: policy checks are rules-based and the LLM only *explains* them. Insights are detected statistically and worded by AI. "Insufficient data" is a first-class answer, not a fake prediction.
- **Money is stored in minor units** (piastres), never as floats. Arabic and English are first-class, with logical CSS properties for real RTL.
- **Security tests**: credential-exposure and secret-redaction suites, a no-hard-coded-keys linter, and a jargon linter that keeps words like "embedding" or "token" out of the customer UI.

## By the numbers

| | |
|---|---|
| Backend code | ~45,000 lines of Python across 13 domain modules and 8 engines |
| Automated tests | 310 passing (244 backend: API, security, tenancy, RBAC, AI engine · 66 frontend), plus `mypy --strict` and 9 enforced import contracts |
| Database | Alembic migrations for foundation, CRM, knowledge, AI, integrations, automation, runtime, support and marketing |
| Platform design | 15 product modules, a workflow SDK and a library of **102 workflow templates across 11 industry packs** (clinics, restaurants, hotels, real estate, retail, e-commerce, education, agencies, law firms, manufacturing, technology), plus a 13-step zero-touch provisioning saga |
| Deployment | One-click Windows installer (Docker, built-in local AI, secrets, company + owner account), office-network HTTPS, backup/restore, offline image bundle |

## Delivery: what the client actually runs

- **One click to install.** `Start Mudir OS` installs and starts everything, generates secrets, creates the company and the owner account, and picks a local model that fits the machine's RAM. Re-running it is safe (idempotent).
- **Built-in private AI.** Runs a local LLM through Ollama (for example `qwen3:8b` on a 16 GB laptop), so company documents never leave the office. Cloud providers (Claude, OpenAI, Gemini) can be switched on with the company's own keys.
- **Grounded answers in Arabic and English.** An Arabic question about an English document gets an Arabic answer with a citation; a question the documents don't cover gets an honest "not in your documents".
- **Office-network mode.** HTTPS on the local network with an exported certificate, only port 443 open, HSTS and a nonce-based CSP.
- **Backup and restore**, verified end to end (row-level-security policies and grants survive a restore), plus an offline bundle that starts without internet.

## Tech stack

**Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 (async), Alembic, Celery
**Frontend:** Next.js 15, React 19, TypeScript, Tailwind v4, shadcn/ui, Framer Motion, Recharts
**Data:** PostgreSQL 16, pgvector, Redis 7, S3-compatible object storage
**AI:** local LLMs via Ollama (built in), Anthropic Claude, OpenAI, Google Gemini (provider-agnostic router), RAG with citations
**Automation:** n8n (headless, REST-driven), HMAC-signed callbacks
**Ops:** Docker Compose, one-click Windows installer, Helm-ready images

## Author

**Ahmed Ashraf AbdelTawab**, AI Engineer
[Portfolio](https://ahmedashrafabdeltawab.github.io) · [LinkedIn](https://www.linkedin.com/in/ahmed-ashraf-ai) · [GitHub](https://github.com/ahmedashrafabdeltawab)

© 2026 Ahmed Ashraf AbdelTawab. All rights reserved. See [LICENSE](LICENSE).
