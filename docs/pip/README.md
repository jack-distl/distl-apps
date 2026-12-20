# Pip's help docs

How the platform works, in plain words, for Pip (the space penguin bottom right) to answer "how do I" questions from.

- Served only to signed-in team through `api/assistant/docs.js` (session checked, Pip's switch on), never in the public app bundle, and each file only to people whose Team access switch opens that tool (`feature:` below).
- Pip's own brain searches them in the browser; Claude reads them through its `search_help` tool.
- **Keep them in step with the app.** When a screen changes, change its doc in the same commit. `pnpm test:assistant` checks every file parses.

Format, one file per area:

```
---
title: Sitemap Tool
feature: sitemap          # optional Team access switch; leave out for everyone
---
## A question-shaped section title
Page: /sitemap/:client    # optional; :client fills in with the client on screen
Also: other words people use for it
Plain answer, a few short paragraphs or - bullets.
```

No secrets, keys, client data or internal hostnames in here.
