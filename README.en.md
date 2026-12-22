<p align="center">
  <img src="assets/logo.png" alt="CVlink" width="420">
</p>

<p align="center"><strong>The right profile, in the right place.</strong><br>
Software that turns a CV database into ready-to-send candidate shortlists, prepared by an in-house agent that keeps learning, and approved by a recruiter.</p>

<p align="center"><a href="https://untxia.github.io/cvlink/"><strong>▶ Try CVlink online</strong></a></p>

<p align="center"><a href="README.md">Français</a> · <strong>English</strong> · <a href="LOGBOOK.md">Logbook</a></p>

---

> The product and its interface are in French; the detailed documentation in [`docs/`](docs/) is in French too.

## Who it is for

**HR companies**, **recruitment firms**, **staffing agencies** and in-house **HR teams** that regularly present candidates to clients or hiring managers.

## The problem

Presenting candidates takes time and is done poorly:

- CVs sit in a piece of software or on a drive, and introduction emails are written by hand;
- links to CVs only work on the sender's own computer;
- every CV holds details that must not reach the client (surname, address, phone number, former employers);
- finding the right profiles **for the job and near the job site** among hundreds of CVs is manual work.

## The solution

1. The recruiter enters the **client's request**: job, job site, start date.
2. They pick the **search area**: a radius (10, 20, 30, 40, 50 km or any other value), one or more **départements** (French counties), a whole **region**, or **no area at all**. The filter is computed by code, never by the agent.
3. The **in-house agent** finds and ranks suitable profiles: same job, or skills that make the candidate able to do it. Each requirement is marked *yes / no / to be confirmed*, with the line from the CV that proves it.
4. The recruiter **keeps or removes** each profile (with a reason); CVlink **learns** from these choices, company by company.
5. They paste the **mailing block** into their email client. Each first name opens a **summarised CV card**: what the person has done, not who they are or where they worked.

### Display rules (non-negotiable)

- **First name only**: never a surname.
- **No phone number, address, email or date of birth.**
- **No employer names**: job titles, assignments and certifications are kept, company names are not.
- Nothing unrelated to the job (age, family status, health, origin…).
- **A human always reviews** before sending.

## The agent: in-house, no API, no language model

*Decisions of 21 November and 3 December 2026.* CVlink sends no CV to any outside service and uses no large language model (LLM). The agent relies on the **retrieval** half of RAG:

- **CV reading** by code (PDF, HTML, text, JSON Resume), detecting jobs, certifications (French forklift licences "CACES", driving licences…) and years of experience with rules and the French **ROME** job taxonomy (France Travail);
- **search** by exact terms, the company's **glossary** of synonyms, and by meaning thanks to a **small local similarity model** that stays inside CVlink (no API; it writes nothing);
- **requirement checks by code**, with the proof taken from the CV;
- **explanations** built from sentence templates ("Forklift driver for 5 years · CACES 3 found in CV");
- **learning**: Keep / Remove decisions train a small ranking model for each company, and every equivalence approved by a human enriches the glossary.

**It starts from zero**: no CVs and no CV model are needed. The small local model ships already trained on public text, the glossary starts from the ROME taxonomy, and the learned ranking is neutral at first. From then on, every CV received and every recruiter decision improve it, company by company. Details in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) (French).

> A **first rule-based version** of the agent already runs in the demo page, with no outside AI. The small local model will complete it.

## Project status

**Demo prototype** with 6 **fictional** CVs and a TypeScript **server foundation**. No real data, no connection to any applicant tracking software.

| Feature | Status |
|---|---|
| Candidate list, search, filter by job | Prototype |
| Mailing block that pastes into an email client (HTML table) | Prototype |
| Summarised CV card when clicking a first name | Prototype |
| Answering a request: chosen area (10–50 km radius or other, départements, regions, or none), map, suggestion to widen | Prototype |
| Per-company learning: Keep / Remove with reason, proven requirements, approved glossary, log | Prototype (stored in the browser) |
| CV cleaning, reading PDF / HTML / text / JSON Resume, area filter (radius, départements, regions), database schema | Done — [`server/`](server/README.md), 171 tests |
| Rule-based in-house agent: CV reading, anonymous card, proven proposals, learned ranking | Done — [`server/src/agent/`](server/src/agent/), built into the page |
| Small local similarity model, full ROME import | To do |
| Company space: account, CV folder import, cards to approve, search | Ready, closed for now (accounts locked) — [`docs/COMPTES.md`](docs/COMPTES.md) |
| Settings, day and night mode, five palettes | Live |
| Accessibility (keyboard, screen reader, larger text, contrast) | Live, human audit still to do — [`docs/ACCESSIBILITE.md`](docs/ACCESSIBILITE.md) |
| Reading Word, OpenDocument, saved emails, scans and photos | Done |
| Mailbox: one receiving address per company | Coded and tried, waiting for a domain and a Brevo key |
| Interactive CVs, ATS exports | To do — see [formats](docs/FORMATS_CV.md) |
| Import from applicant tracking software (files, export, API) | To do — see [integrations](docs/INTEGRATIONS.md) |
| World map, city search in every country | Prototype |
| CVs in English, Spanish, Portuguese, German, Italian, Dutch | Prototype |
| Multi-company database | Installed and tested |
| Compare several candidates, with the agent's view | Prototype |
| Sign-in screen | Ready, switched off |
| Address geocoding | To do |
| Accounts, organisations, private CV links | To do |
| GDPR review | To do before any real data |

Details in the [roadmap](docs/FEUILLE_DE_ROUTE.md) and history in the [logbook](LOGBOOK.md).

## Try it

**Online**: [untxia.github.io/cvlink](https://untxia.github.io/cvlink/) (fictional CVs only). The agent works there, entirely in the browser.

**On your computer**: open [`app/index.html`](app/index.html) in a browser. The list, search, mailing block, copy, CV card, radius and map work offline (only Google Fonts need the internet).

```bash
cd app && python3 -m http.server 8080
# then http://localhost:8080
```

**Server** (foundation tests):

```bash
cd server
npm install
npm test
```

## Repository layout

```
cvlink/
├── app/                      Prototype (single HTML page)
│   ├── index.html
│   └── cv/                   6 fictional CVs as PDF (opaque file names)
├── server/                   TypeScript foundation: cleaning, CV reading, radius, SQL schema, tests
├── assets/                   Logo, icon, design tokens (tokens.css)
├── docs/                     Detailed documentation (French)
│   ├── CHARTE_GRAPHIQUE.md   Visual identity
│   ├── ARCHITECTURE.md       Target architecture and data flow
│   ├── AGENT_IA.md           Agent role and rules
│   ├── RGPD.md               Personal data (GDPR), risks, measures
│   ├── APPRENTISSAGE.md      How CVlink improves, company by company
│   ├── FORMATS_CV.md         Reading every CV format
│   ├── INTEGRATIONS.md       Connecting CVlink to applicant tracking software
│   └── FEUILLE_DE_ROUTE.md   Roadmap
├── skills/                   Reusable rules for preparing CV cards
├── .github/                  Issue and pull request templates
├── README.md  README.en.md   Overview (French, English)
├── CARNET_DE_BORD.md  LOGBOOK.md   History and decisions (French, English)
└── CHANGELOG.md  CONTRIBUTING.md  SECURITY.md  LICENSE
```

## Target architecture (summary)

```
CV source (applicant tracking software, folder, file import)
   │  scheduled import or connector
   ▼
Reading + cleaning (code) → canonical profile, geocoded location, EU-hosted database
   │
   ├─ chosen radius (or none), availability, organisation   ← code
   ▼
In-house agent: search (terms + glossary + ROME + small local model) → requirement checks → learned ranking
   │  at most 5 profiles, with proofs and reasons
   ▼
Recruiter: keeps / removes, copies the block  →  sends from their own email
   │
   └─ every decision feeds the glossary and the learned ranking
```

Principle: **code enforces the strict rules** (radius, anonymisation, access rights); **the agent searches and ranks** cleaned profiles; **the recruiter decides**. Details in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) (French).

## Data and privacy

Real CVs are personal data. **No real CV may ever enter this repository** (see `.gitignore`). Read [`docs/RGPD.md`](docs/RGPD.md) before connecting any data.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). To report a security or data issue: [`SECURITY.md`](SECURITY.md).

## Licence

Proprietary project, all rights reserved — see [`LICENSE`](LICENSE).

## Author

Christophe Datcharry · [@untxia](https://github.com/untxia)
