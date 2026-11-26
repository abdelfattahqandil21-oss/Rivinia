# Dependency Direction

## Required direction

Domain UI -> domain behavior.

Domain behavior -> approved shared infrastructure
when an actual capability is required.

Optional integrations -> their explicit public dependencies.

Core must not import domain-specific Rivinia libraries.

## Constraints

No circular package or entry-point dependencies.

No cross-package private source imports.

No mandatory Core dependency for a package
that does not require Core capabilities.

Do not force Env or HTTP to depend on Core
without demonstrated shared infrastructure needs.

Theme styling integration must preserve safe
component fallbacks and consumer customization.

Localization integration must not require every
component consumer to install a translation runtime.

## Dependency evidence

The final package dependency graph must be derived
from approved contracts and verified package manifests.

Historical dependencies are not automatically
carried into the rebuilt architecture.

Build-time dependency governance is separate
from runtime entity registration and coordination.
