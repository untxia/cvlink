# Logbook — CVlink

<p><a href="CARNET_DE_BORD.md">Français</a> · <strong>English</strong> · <a href="README.en.md">README</a></p>

This logbook tells **what was done, what was decided and why**, in order. Technical details of each version are in [`CHANGELOG.md`](CHANGELOG.md) (French).

Most recent entries first.

---

## 22 December 2026 (morning) — Vivid colours, day and night, settings, accessibility

**Decisions**
- Colours were too dull: five vivid palettes to choose from, Lagoon by default.
- All accounts stay closed, company space included, until Christophe gives the go-ahead.

**Done**
- **Day and night**: one button at the top of every page; the map follows.
- **Settings**: colours, text size, contrast, animations, starting place and distance, number of profiles, mail text and signature, agent learning.
- **Accessibility**: keyboard, screen readers, larger text. Automatic checks show no error; a human audit is still to do (`docs/ACCESSIBILITE.md`).
- **Lock**: closed on the pages and in the database.

---

## 22 December 2026 (night) — Compare, with the agent, and sign-in screen

**Decisions**
- Recruiters can put several candidates side by side and keep several at once.
- The sign-in screen is ready but **switched off**.

**Done**
- **Compare**: 2 to 4 candidates from the list, or everyone the agent suggests. Job, experience, availability, distance, skills.
- **The agent takes part** (`server/src/agent/comparaison.ts`): it reads the need, says what is proven, what is missing and which question to ask. It never names a winner. Every choice teaches it.
- **Sign-in** (`app/connexion.html`, guide in `docs/COMPTES.md`): account, forgotten password, company space. Tried against a fake server, not the real one yet.

---

## 22 December 2026 (night) — A company can add its own CVs

**Decisions**
- For tests, the company uses the CVs it has **already received**: replies to its ads and unsolicited applications.
- Mailbox: the company **forwards** applications to a CVlink address. CVlink never enters its mailbox. Reading Gmail directly would require a yearly Google security assessment.
- A card is only proposed once a person has approved it.

**Done**
- New page [`app/espace.html`](app/espace.html): account, import, cards to approve, search, mailbox.
- Reads Word, OpenDocument, saved emails, scans and photos. Scans are read on the recruiter's own device.
- Live trial with a fictional email (one Word file, one PDF): CVs filed and anonymised, then everything erased, files included.

**Note**: receiving emails still needs a domain and a Brevo key. No real CV before the GDPR agreement is signed.

---

## 22 December 2026 (night) — "Relief" style, database installed

**Decisions**
- Style picked out of four: **Relief** (3D keys) with the **large map**, and many animations.
- "untxia's Project" paused on Supabase to free a slot on the free plan.

**Done**
- Page rebuilt in five sections: Search, Candidates, Mail, Add, Feedback. The map comes first; profiles are decided one at a time (buttons, swipe or arrow keys).
- Every animation answers a gesture. They stop when the device asks for reduced motion.
- Database installed on Supabase, project "cvlink", in Paris. Checked identical to the tested version (`server/scripts/empreinte-base.sql`); 7 isolation checks passed online.

**Still to do**: the sign-in screen. The page is still a demo and writes nothing to the database.

---

## 22 December 2026 (night) — Getting CVlink ready for the world

**Decision**: prepare other countries now (data, accounts, map, languages), and check each country before selling there.

**Done**
- **Multi-company database** (`supabase/migrations/`): accounts, invitations, three roles, country, language, currency, private links, automatic erasure. 28 tests: one company never sees another's data. **Not installed on Supabase yet.**
- **Agent in seven languages**: French, English, Spanish, Portuguese, German, Italian, Dutch. Tested on 600 fictional foreign CVs. A foreign certificate is never counted as a CACES.
- **Free world map, no key**, city search in every country, "Around me" button, search by country.
- Fixed: plural job names ("2 caristes") were not understood.
- Worldwide review of [CV libraries](docs/BIBLIOTHEQUES_CV.md).

**Note**: we wrote the test CVs ourselves. The interface is still in French. No country is marked "open" until its law and certifications have been checked.

---

## 22 December 2026 — The in-house agent works

**Decisions**
- CVlink becomes a **SaaS** rented by subscription. Default hosting: Supabase (EU) and Vercel; payment (Stripe) comes last.

**Done**
- **Rule-based in-house agent**, no API and no outside AI: it reads a CV, prepares the anonymous card, proposes profiles with proof and learns from Keep / Remove. It works on the online site.
- **1,000 fictional French CVs** generated on every test run, and a survey of existing [CV libraries](docs/BIBLIOTHEQUES_CV.md) (French). **171 tests**.
- Checked by the **Ikerle** (security) and **Sendo** (code quality) agents; automatic tests added.

**Note**: these results are on invented CVs. Real CVs, with consent, are needed to know the true quality.

---

## 3 December 2026 (evening) — Search by département or region

**Decision**: besides a radius, the recruiter can search **by département** (one or more) or **by whole region**.

**Done**
- Prototype: "Département ou région…" choice in the search area; entry by number ("17") or name ("Gironde", "Nouvelle-Aquitaine") with suggestions; several choices, each removable; suggestion to add the neighbouring département with the most candidates.
- Server: list of the 101 départements and 18 regions, search by départements in `searchScope`, `departement` column in the database; 11 tests added, **118 tests** in total.
- Prototype online: [untxia.github.io/cvlink](https://untxia.github.io/cvlink/).

---

## 3 December 2026 — Small local model, continuous learning, bilingual docs

**Decisions**
- **The agent uses a small local similarity model** that stays inside CVlink: no API, no language model, it writes nothing. It matches related jobs the glossary does not know yet.
- **It learns continuously**: every CV received is searchable at once and enriches the glossary (after human approval); every recruiter decision trains that company's ranking, retrained each night and put into service only if it does at least as well as before.
- **Starting from zero**: there are no CVs and no CV model yet, and that is not a blocker. The small model ships already trained on public text, the glossary starts from the ROME taxonomy, and the learned ranking is neutral at first. A **fictional test set** (about fifty invented CVs) is used until real CVs arrive.
- **CVs are read by rules** (sections, ROME, certifications, dates); difficult CVs go to a human review queue.

**Done**
- README in French ([`README.md`](README.md)) and English ([`README.en.md`](README.en.md)), linked to each other.
- This logbook, in French ([`CARNET_DE_BORD.md`](CARNET_DE_BORD.md)) and English.
- `docs/ARCHITECTURE.md` and `docs/AGENT_IA.md` rewritten for the in-house agent; CV formats, learning, GDPR, roadmap and server docs aligned (no AI provider, no AI key).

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

**Question raised that day**: small local similarity model, or no model at all? *Settled on 3 December: small local model.*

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
| Model | One small local similarity model, inside CVlink, no API; starts without any CV | 3 Dec 2026 |
| Search | Exact terms + glossary + ROME + small local model, ranking learned per company | 3 Dec 2026 |
| CV reading | By rules; human review queue below a confidence score of 0.6 | 3 Dec 2026 |
| Search area | Chosen per request: radius (10 to 50 km or other), départements, regions, or none; computed by code | 3 Dec 2026 |
| Map | Candidates placed at town level, never at their address | 21 Nov 2026 |
| Learning | Continuous, through data (CVs received, feedback, glossary), isolated per company; a new ranking goes live only if it does better | 3 Dec 2026 |

## Next steps

1. Build the **fictional test set**: about fifty invented CVs, 30 to 50 requests with the profiles recruiters would have chosen.
2. Rebuild the prototype to run on rules, without Claude's AI.
3. Server side: rule-based CV reading, choosing the small local model on the test set, search, glossary and ROME, learned ranking.
4. Geocoding at import (French national address base) and a real map.
5. Make the GitHub repository **private** (it is public).
