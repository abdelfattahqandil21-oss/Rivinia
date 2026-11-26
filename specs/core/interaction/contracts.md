# Focus and Scroll Contracts: C05

Status: IMPLEMENTATION CANDIDATE; RUNTIME VERIFICATION PENDING

Trace: CORE-INT-001 through CORE-INT-007 (partial coverage).

## Focus

`focusFirstEligible(candidates, boundary?)` attempts explicit ordered HTML
focus candidates using native focus with preventScroll. It skips disconnected,
disabled, hidden, explicitly inert and out-of-boundary candidates. It checks
actual active focus through accessible shadow roots and returns the successful
candidate, or null. Native inertness can refuse focus. It does not trap Tab,
choose an application-specific fallback, or attempt to pierce closed roots.
The caller provides the current eligible interaction boundary, including
when restoring focus after overlay closure. Callers must not use a stale scope
or pass candidates from an unrelated document. Native focus listeners may
perform their own side effects; no unconditional scroll guarantee is claimed.

## Scroll locking

`acquireScrollLock(document)` returns one independent disposable reference.
The first acquisition owns inline overflow-x/y on the document root and body;
the final release restores previous values and priorities. Acquisitions in
separate documents are independent. Repeated release is a no-op. The owner
must dispose its own handle. Callers must not mutate the owned overflow values
or replace body/root while locked. Competing important CSS declarations,
mobile viewport quirks, scrollbar compensation and scroll-position preservation
are not covered by this first contract. Consumers may need additional design.

## Reveal

`revealInScrollContainer(container, target)` requests immediate nearest-edge
scrolling in the explicitly provided connected untransformed container only.
The target must be a composed descendant. An oversized item spanning both
edges does not trigger movement on that axis. The caller selects the real
scroll owner and handles nested scrolling, virtualization, sticky obstruction,
scroll snapping and custom padding as appropriate. It does not call
scrollIntoView or move focus. The browser owns scrolling constraints.

## Verification

Prepared unit fixtures cover fallback focus, scope, inertness, independent
lock references, inline style restoration, reveal and clipping calculation.
Real browsers must verify RTL, native modal focus restoration, multiple modal
locks, wheel/touch and document scroll preservation. Runtime tests remain pending.
