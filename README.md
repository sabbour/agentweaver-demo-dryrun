# AgentWeaver demo dry-run app

A minimal, dependency-free static web app used as the target repository for
AgentWeaver's "Blueprint to shipped fix" demo recording.

- `npm run build` — copies static assets into `dist/`.
- `npm test` — runs a regression check for the seeded bug in
  [issue #1](https://github.com/sabbour/agentweaver-demo-dryrun/issues/1)
  (welcome banner overlaps the primary CTA on narrow tablet widths).

No external dependencies are required, so this app can build and test
instantly inside any sandbox.
