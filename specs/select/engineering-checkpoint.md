# Select engineering checkpoint — unreleased 2.0.0-alpha.2

Owner approved the visual design during the showcase review. Automated checks passed on the tested worktree; this is an engineering checkpoint, not release approval. The Core source was unchanged from its verified checkpoint.

## Recorded gates

| Gate | Result |
| --- | --- |
| Governance | PASS |
| Governance tests | PASS |
| Build Core and Select | PASS |
| Package boundaries and sizes | PASS |
| Showcase production build | PASS |
| Select unit TypeScript | PASS |
| Select browser TypeScript | PASS |
| Scoped ESLint | PASS |
| Scoped Prettier | PASS |
| Git whitespace | PASS |
| Core units | PASS |
| Select units | PASS |
| Core browser | PASS |
| Select acceptance | PASS |
| Select diagnostics | PASS |
| Select visual evidence | PASS |
| Production prerender build | PASS |
| Select hydration across three engines | PASS |
| Source unchanged throughout QA | PASS |
| Core unchanged | PASS |

Tested HEAD: `d7d1f232aedca29f341f60429d70f835c3668e5d`. Tested source fingerprint: `b8fda404a3cb7e37e8b3c3208df2c695f2783cad7bb7e5ddb6cf556d2ce79272`.

## Changes included

- Strict cursor-cycle and known-total validation; retry and cancellation regressions.
- Select field and option polish, brand tokens, remote loading presentation, and continuous multi rows.
- Opt-in visible row target with viewport fit and virtual row support; existing defaults retained.
- Expanded units, browser diagnostics, lifecycle and hydration coverage, and standalone design showcase.

## Outstanding sign-off gates

- Review public declarations and R02/R04/R05/R06 owner decisions; current Core policy is unchanged.
- Native OS IME, screen reader, native pen/capture/multiple pointers and real-device checks where applicable.
- Full integration with actual Rivinia Modal, Menu and Toast; native dialog fixture is limited evidence.
- Review visual evidence, motion/transient contrast, rich templates, and extreme short-height fallback. Automated screenshots are not a visual baseline comparison.
- Keep release blocked pending these gates and explicit coordinated publication approval.

See [overlay integration](overlay-integration.md) and [visual tokens](visual-presentation-tokens.md). No release or version bump is performed.
