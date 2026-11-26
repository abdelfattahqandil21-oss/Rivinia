# Styling Conventions

Convention: CV-10

## CV-CSS-001: Token contract

At the component read site, use:

Component token -> semantic token -> built-in fallback.

Consumer overrides must remain effective.

Do not introduce competing local defaults that
shadow the shared theme contract.

## CV-CSS-002: Encapsulation

Avoid global style leaks, !important,
and ::ng-deep.

Do not fix cascade defects by increasing
specificity without understanding their cause.

## CV-CSS-003: Layout

Prefer intrinsic and container-aware sizing.

Consumers control field width and surrounding layout.

Support narrow containers, short viewports, zoom,
long content, and nested scrolling.

## CV-CSS-004: Customization

Separate appearance from behavioral contracts.

Support logical properties and direction-aware layouts.

Optional visual variants and motion must not force
unnecessary runtime behavior.

## CV-CSS-005: Compatibility

Verify supported CSS features and graceful fallbacks.

Test relevant plain CSS, SCSS, Tailwind, Bootstrap,
and Less consumer combinations.

Do not make a styling framework a runtime requirement.

Enforcement: CSS checks, computed-style tests,
consumer fixtures, and visual review.
