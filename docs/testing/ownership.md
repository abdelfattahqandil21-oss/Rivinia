# Test Ownership

## Target physical layout

    unit-tests/<library>/
    unit-tests/tooling/
    e2e/tests/<library>/
    e2e/tests/integration/
    e2e/fixtures/
    e2e/configs/
    e2e/support/

Create directories only when tests or supporting
artifacts actually require them.

Library behavior tests have a logical package owner.
Cross-library contracts have an integration owner.

Use dedicated schematic and SSR coverage where required.

Angular tests run through the configured Angular builder.
Pure TypeScript and tooling tests may use a suitable
independent runner.

Fixture applications are not publishable libraries.
