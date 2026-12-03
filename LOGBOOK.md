# Logbook — CVlink

<p><a href="CARNET_DE_BORD.md">Français</a> · <strong>English</strong> · <a href="README.en.md">README</a></p>

This logbook tells **what was done, what was decided and why**, in order. Technical details of each version are in [`CHANGELOG.md`](CHANGELOG.md) (French).

Most recent entries first.

---

## 3 December 2026 — Bilingual documentation

**Done**
- README in French ([`README.md`](README.md)) and English ([`README.en.md`](README.en.md)), linked to each other.
- This logbook, in French ([`CARNET_DE_BORD.md`](CARNET_DE_BORD.md)) and English.
- The README reflects the 21 November decision: in-house agent, no API, no language model.

**Still to align**: `docs/ARCHITECTURE.md` and `docs/AGENT_IA.md` still describe a swappable language model; they will be rewritten for the no-LLM agent.

---

## 21 November 2026 — In-house agent, chosen search radius

**Decisions**
- **Grok is dropped.**
- **The agent is built into CVlink: no API, no large language model (LLM).** It relies on the *retrieval* half of RAG: rules, glossary, the French ROME job taxonomy, requirement checks by code, and ranking learned from recruiters' feedback.
- **Search approach**: hybrid search (exact terms + synonyms), glossary-based query variants (the *RAG Fusion* idea, without calling an AI), re-ranking, then ranking learned from each company's Keep / Remove decisions.
- **Radius chosen by the recruiter or the company** for each request: 10, 20, 30, 40, 50 km, any other value, or **no radius**. With no radius, the search is based on people's experience only; distance is only displayed.
- Distance matters when a radius is chosen: avoid proposing someone an hour's drive away, keep people close to home.
- **Map** showing candidates at town level (never their address).

**Done**
- Prototype: radius choice, "Widen to N km" or "No radius" button, distance shown on each profile, simplified map (job site, radius circle, candidates searched, outside the radius, proposed).
- Server: radius filter rebuilt (optional radius, optional per-company cap), 13 tests added, **107 tests** in total.
- Architecture documentation updated (Grok removed).

**Open question**
- Add a **small local similarity model** (runs on the server, no API, writes nothing) to match related jobs the glossary does not know yet? Or **no model at all**, with a richer glossary from the start?

---

## 26 October 2026 — CVlink becomes a product

**Decisions**
- **CVlink is a standalone product** for HR companies, recruitment firms, staffing agencies and HR departments. No more ties to a specific client or software.
- Name **CVlink** (short, close to the original idea "CVTech Mailing").
- The agent must read **any CV format** (PDF, scans, Word, HTML, interactive CVs, ATS exports) and **learn from every CV received**, never mixing companies.
- The **distance filter is computed by code**, never by AI. Radius of 10 km, then raised to 20 km.
- The API considered at the time was **Grok** (dropped on 21 November).

**Done**
- Visual identity: 3D logo with a floating icon, brand guidelines v2.0 (indigo tile, indigo "CV", teal "LINK").
- GitHub repository [`untxia/cvlink`](https://github.com/untxia/cvlink): README, proprietary licence, contribution and security guides, issue templates.
- Documentation: architecture, agent, GDPR, integrations, CV formats, learning, roadmap.
- Prototype: answering a recruiter's request (at most 5 profiles), Keep / Remove with reason, *yes / no / to be confirmed* requirements with proof, learning log, glossary approved by a human.
- TypeScript server foundation: CV cleaning (first name only, contact details and employers removed, hidden text detected), reading PDF / HTML / text / JSON Resume, PostgreSQL schema isolated per company.

---

## October 2026 — The starting point

**The need**: a staffing agency emails its clients to present candidates. The links to the CVs pointed to files on the recruiter's own computer, so they worked for nobody else.

**Done**
- First prototype: candidate list, **mailing block** that pastes into the email client (Job · Candidate · Profile · Availability), **clickable first name** that opens a summarised CV card.
- Rules set from day one: **first name only**, no phone, address, email or employer name; keep what the person has done; **a human always reviews** before sending.

---

## Decisions in force

| Topic | Decision | Since |
|---|---|---|
| Positioning | Standalone product for recruitment professionals | 26 Oct 2026 |
| Display | First name only, no contact details, no employers | Oct 2026 |
| Review | A human reviews before every send and approves every glossary equivalence | Oct 2026 |
| Agent | In-house, no API, no language model; RAG on the retrieval side | 21 Nov 2026 |
| Search | Exact terms + glossary + ROME, re-ranking, ranking learned per company | 21 Nov 2026 |
| Radius | Chosen per request: 10 to 50 km, other value or none; computed by code | 21 Nov 2026 |
| Map | Candidates placed at town level, never at their address | 21 Nov 2026 |
| Learning | Through data (feedback, glossary), isolated per company | 26 Oct 2026 |

## Next steps

1. Decide: small local similarity model, or no model at all.
2. Rewrite `docs/ARCHITECTURE.md` and `docs/AGENT_IA.md` for the no-LLM agent.
3. Rebuild the prototype to run entirely on rules, without Claude's AI.
4. Build a **test set**: 30 to 50 requests with the profiles recruiters would have chosen.
5. Server side: geocoding at import (French national address base), search, glossary and ROME, learned ranking.
6. Make the GitHub repository **private** (it is public).
