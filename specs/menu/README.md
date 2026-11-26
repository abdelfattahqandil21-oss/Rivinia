# Menu Specifications

Package: @rivinia/menu

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own command, action, checkbox, radio and submenu interaction.

## Core integration

Shared overlay, registration, navigation, typeahead and focus.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/menu/src/lib/menu-controller.ts`
- `projects/menu/src/lib/services/rivinia-menu.ts`
- `projects/menu/ui/src/lib/components/menu/menu-panel.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

### MENU-ITEM-001: Item identity

**Requirement:** Menu item identity and order MUST remain stable across updates.

**Acceptance:** Reordering and dynamic item removal preserve valid active state.

### MENU-ITEM-002: Item semantics

**Requirement:** Actions, checkbox items, radio items and separators MUST retain their distinct semantics.

**Acceptance:** Activation and accessible state match each supported item kind.

### MENU-NAV-001: Keyboard navigation

**Requirement:** Menu navigation MUST define disabled eligibility, boundary movement and typeahead.

**Acceptance:** Verify Arrow keys, Home, End and locale-sensitive typeahead.

### MENU-NAV-002: Activation

**Requirement:** One user activation MUST NOT cause duplicate command execution.

**Acceptance:** Pointer and keyboard activation each invoke the intended action once.

### MENU-UI-001: Projected content

**Requirement:** Custom menu content MUST preserve documented focus and activation behavior.

**Acceptance:** Projected templates, headers, labels and supported action items remain interactive.

### MENU-OVL-001: Nested menus

**Requirement:** Submenus MUST respect logical parent ownership and dismissal eligibility.

**Acceptance:** Opening and dismissing nested menus preserves the correct owner and sibling state.

### MENU-OVL-002: Disabled owner

**Requirement:** Disabling or destroying an open menu owner MUST release the interaction safely.

**Acceptance:** Disabled and removed triggers prevent subsequent unintended activation.

### MENU-INT-001: Optional integrations

**Requirement:** Router integration MUST remain optional.

**Acceptance:** Basic menu consumers contain no unnecessary router-integration implementation.


## Pending design decisions

Finalize item definitions, action payloads, submenu policy, disabled navigation, template roles and router entry-point admission.

## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

No runtime acceptance tests have been executed.
