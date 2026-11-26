# Accessibility and Internationalization

Convention: CV-11

## CV-A11Y-001: Accessible semantics

Use native semantic elements where appropriate.

Apply the relevant ARIA authoring pattern and
avoid contradictory or redundant ARIA attributes.

Target applicable WCAG 2.2 AA criteria.

## CV-A11Y-002: Interaction

Support keyboard, pointer, and touch interaction
according to the component contract.

Ensure meaningful focus order, visibility,
restoration, and disabled behavior.

## CV-A11Y-003: Overlay interaction

Resolve focus and dismissal through eligible
interaction ownership, not visual order alone.

Do not allow unrelated notifications to capture
Escape or steal focus.

## CV-A11Y-004: Internationalization

RTL is a first-class requirement.

Localize user-visible strings and document
locale-dependent parsing and formatting.

Preserve the six Arabic plural categories
where plural formatting is applicable.

## CV-A11Y-005: User preferences

Respect reduced motion and forced-color environments.

Verify zoom, readable content, and appropriate
interactive target sizing.

Automated accessibility checks supplement but
do not replace keyboard and assistive-technology review.

Enforcement: browser interaction, axe,
manual accessibility review, RTL fixtures.
