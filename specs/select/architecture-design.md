# Select architecture and API decisions

Status: PROPOSED

Target: 2.0.0-alpha.2

Scope: Plan and Design for @rivinia/select

The [Select requirements](README.md), [package boundaries](../../docs/architecture/package-boundaries.md), [dependency direction](../../docs/architecture/dependency-direction.md), and [approved rebuild decisions](../../docs/decisions/README.md) govern this proposal.

## Proposed responsibility boundaries

| Responsibility | Owner | Inputs, outputs and lifetime |
| --- | --- | --- |
| Selection state | Select domain, per control or explicitly controlled by the consumer | Committed values and stable identities. Validate and apply one atomic user mutation or external synchronization. DOM-free. |
| Option collection | Select collection owner | Authoritative data or projected registrations, ordered snapshots and display metadata. Outlives any rendered window. |
| Active option and navigation | Select interaction session | Projects eligibility and order into Core resolvers. Owns active identity, keyboard intent and reveal scheduling. Ends with the session. |
| Search and filtering | Select interaction session plus consumer policy | Owns draft query and session resets. Local matching uses an admitted Select policy. Remote search reports intent and consumes eligible results. |
| Remote data | Application consumer | Owns fetch, credentials, server filters, cache, transport cancellation and error mapping. |
| Loading and pagination | Consumer for request status and cursors. Select data integration for rendering and acceptance. | Validates session and generation, merges pages and reports demand. Distinguishes initial, refresh and page status. |
| Forms | Angular binding at the control boundary | Translates a single value owner, interaction flags and user commits. The form owns validation, reset and form metadata. |
| Accessibility | Select interaction and presentation | Assigns roles, names, focus owner, IDs, announcements and semantic projection. |
| Overlay lifecycle | Select session and admitted host integration | Registers explicit logical ownership and composes positioning, visibility and document handles. Select decides and performs close. |
| Presentation | Optional Angular presentation | Trigger, search, list viewport, status, summary, theming and optional actions. Renders state and reports intent. |

The selection engine is a domain responsibility. Start with the smallest internal representation that preserves its invariants. One control uses one committed-value authority and one interaction owner per session. Multiple views can consume a shared external value through independent sessions if approved. Shared internal controllers and shared document/session handles are outside the proposed baseline.

Start with the DOM-free selection engine scope below. Inline is the first proposed host. Floating Select-only single and editable single are candidates after overlay approval. Admission is per interaction and host combination. Custom presentation can consume state and issue domain intents while the interaction owner retains option semantics. Tree, List and ComboBox implementation designs, shared selection packages, grid, modal-style, fullscreen and bottom-sheet hosts, staged Apply/Cancel and persistent history require separate review. Reusable evidence supports stable keys, ordered snapshots, explicit focus intent, scoped resource cleanup and stale-result guards.

Select depends only on admitted Angular and Core capabilities. Optional styling follows the rebuild styling convention and admitted Theme direction. Forms, i18n and Table may compose admitted Select behavior at their own boundaries. Prove isolation of optional hosts, history, Forms package and virtualization with packed builds before assigning entry points.

## Naming and visibility review

[CV-02](../../docs/conventions/naming/README.md) governs future names. Use responsibility-based kebab-case paths, PascalCase types and runtime classes, camelCase members, branded public runtime classes and meaningful Angular artifact suffixes. Component selectors use the rv- namespace. Directive attributes and pipes use rv camelCase. Inputs and outputs avoid library prefixes. Use meaningful lifecycle verbs and distinguish requests, guards and completed events. Public providers follow the prescribed naming pattern if a provider is approved. Convention examples confer no export authority.

The archived SelectController, writable compatibility signals, prefixed directive inputs, implicit controller fallback, constructor and DI helpers, selector family, UI placement aliases and Popup-related names are evidence. Their adoption as V2 API is **BLOCKED** pending explicit export and behavior review.

Under [CV-API-001–006](../../docs/conventions/contracts/README.md), selection state and session handles are internal, writable fields are private, and templates get only their necessary surface. Public and extension contracts are **BLOCKED** pending admission. Review custom option templates for effect on names and descendant controls. Inheritance has no evidenced use case. Future entry points require independently useful capabilities, explicit export and declaration baselines, supported and rejected import fixtures, and bundle evidence. A protected template member has no supported subclass contract.

## Initial Select Engine scope

After approval, Build starts with a per-control, DOM-free engine for fixed single/multiple modes. Cover key extraction and validation, atomic external synchronization, ordered selected identities and payloads, clear, commit eligibility and retained label reconciliation. Supply validated ordered option snapshots through a Select-owned collection boundary. Exclude query, active focus, request orchestration, overlay, forms metadata and presentation from engine ownership.

## Deferred feature inventory

Editable multi, floating multi, standalone ComboBox, Tree, List, virtualization, modal-style and adaptive hosts, staged Apply/Cancel, optional records and persistence, package-specific Forms integration, and speculative extension points each require separate admission.

## Decision register

| Status | Decision |
| --- | --- |
| Approved existing architecture | Angular-first, domain UI depends on domain behavior, shared infrastructure comes from admitted Core mechanisms, Popup retirement, feature isolation and unified Test. |
| Proposed recommendation | Fixed-mode DOM-free engine first, then admitted inline interaction. Use one option authority, separate mounted mapping, and separate CVA and Signal Forms integration boundaries. |
| Requires owner approval | All blocked decisions below. Proposed behavior, defaults and public surface require explicit approval before the affected Build work. |

## Owner decisions

| Decision | Proposed disposition or missing evidence | Gate |
| --- | --- | --- |
| Selection representation and equality | Approve payloads, key extraction, nullability, duplicate-value behavior, same-key replacement and change rules in the [selection contract](selection-contract.md). | BLOCKED for public value design |
| Control and extension surface | Confirm supported combinations, templates, theme hooks, selectors, configuration, outputs, provider need and package entry points. | BLOCKED for API admission |
| Accessibility patterns | Approve listbox-based selection and validate composite focus and portalled associations. An editable multi-select pattern needs demonstrated semantics and AT evidence. | BLOCKED for editable multi-select and unvalidated hosts |
| Forms | Verify independent CVA and FormValueControl bindings with real Angular 22.3 consumers, including host-directive metadata if used. Agree package and binding placement. | BLOCKED for API admission |
| Overlay | Resolve R04 sibling policy and R05 pointer timing. Establish visibility admission, presentation scope and R06 sizing. | BLOCKED for floating Select |
| Remote data | Approve intent/result transport, page identity and overlap policy, totals, dismissal behavior and normalization ownership. | BLOCKED for public remote integration |
| Virtualization | Decide admission and prove focus, scrolling, IDs, row measurement and truthful counts. | BLOCKED for renderer admission |
| Recent selections and adaptive hosts | Establish demand, scope, behavior, accessibility and bundle costs per feature. | BLOCKED for optional feature admission |
| SSR identity | Approve deterministic document-unique IDs across hydration, multiple roots and renderer windows. | BLOCKED for DOM contract |
