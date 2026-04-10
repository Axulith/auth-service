# Service Rules

## Purpose

This service is the source of truth for its own domain inside Axulith.

Its responsibilities include:
- owning and enforcing its domain truth
- exposing explicit transport contracts
- validating domain invariants inside the service boundary
- managing its own persistence boundary
- publishing or consuming integration events where justified

This file defines local rules for AI coding agents working inside this service directory.

Any deeper `AGENTS.md` may add more specific local guidance, but must not contradict this file or the root `Axulith/AGENTS.md`.

---

## Technology Baseline

Current baseline for this service:
- **Framework:** NestJS
- **Language:** TypeScript
- **External communication:** gRPC by default, events where justified
- **Transport contracts:** Protobuf (`.proto`)
- **Persistence:** owned by this service only
- **Observability:** structured logs, correlation IDs, health checks

If stack choices change, update this file explicitly.

---

## Core Rules

1. This service owns its domain truth.
2. Do not move domain ownership into `gateway` or unrelated services.
3. Keep service boundaries explicit and contract-driven.
4. Do not access another service database directly.
5. Do not rely on another service to enforce this service’s domain truth.
6. Prefer simple, explicit design over speculative abstractions.
7. Never hardcode secrets, keys, or credentials.
8. Keep modules small enough that responsibilities remain obvious and auditable.
9. Do not treat the service domain as one giant implementation bucket.
10. Prefer splitting by capability over accumulating large generic files.

---

## Domain Ownership

This service owns:
- its own domain decisions
- its own domain validation
- its own persistence boundary
- its own transport handlers
- its own internal orchestration
- its own domain-related policies

This service does not own:
- another service’s domain truth
- gateway request orchestration
- direct cross-service persistence access
- cross-domain business ownership unless explicitly documented

Rule:

Domain truth must live in the owning service. Other services may consume outputs from this service, but they do not redefine its truth.

---

## Internal Service Structure

This service must be organized by **domain capabilities**, not as a flat set of giant generic files.

Preferred top-level service shape:

```text
service-name/
  src/
    main.ts
    app.module.ts

    config/
    common/

    modules/
      <domain>/
        <domain>.module.ts

        <capability-a>/
        <capability-b>/
        <capability-c>/
      health/

Capability-first rule

Inside modules/<domain>/, split implementation by capability when the behavior changes for different reasons.

Examples of valid capability modules:
	•	create
	•	update
	•	delete
	•	search
	•	lifecycle
	•	billing
	•	notifications
	•	status
	•	policies
	•	scheduling

The exact capability names depend on the service domain.

Do not create empty or speculative modules.

Why this rule exists

A single <domain>.grpc.controller.ts or <domain>.service.ts easily becomes a dumping ground for unrelated flows.

That structure is not acceptable.

If one file is becoming a mixed implementation bucket, split the capability.

⸻

Internal Layering Rules

Within each capability module, use explicit layers when they provide real separation of concerns.

Preferred internal shape:

modules/
  <domain>/
    <capability>/
      <capability>.module.ts
      transport/
      application/
      domain/
      infrastructure/

Layer responsibilities

transport/
Owns transport-facing code only.

May contain:
	•	gRPC controllers/handlers
	•	transport DTOs
	•	request/response mapping
	•	transport-level input parsing

Must not contain:
	•	persistence logic
	•	domain policy logic
	•	complex orchestration
	•	business invariants

application/
Owns use-case orchestration.

May contain:
	•	use cases
	•	application services
	•	ports/interfaces when they define a real boundary

This layer coordinates domain logic, repositories, and adapters.

It must not become a generic god-service.

domain/
Owns domain rules and invariants.

May contain:
	•	entities
	•	value objects
	•	domain services
	•	domain-specific exceptions
	•	policy services

This is where domain truth is decided.

infrastructure/
Owns technical implementation details.

May contain:
	•	Prisma repositories
	•	external clients
	•	event publishers
	•	persistence mappers
	•	third-party adapters

This layer implements ports required by the application/domain layers.

⸻

File Size and Responsibility Rules
	1.	Do not allow transport handlers/controllers to grow into multi-hundred-line files that serve unrelated flows.
	2.	Do not allow a generic <domain>.service.ts to become the orchestration point for all service behavior.
	3.	Split files when they change for different reasons.
	4.	Split files when methods use substantially different dependencies.
	5.	Split files when one class mixes unrelated capabilities.
	6.	Prefer one clear use case per file for important or risky flows.
	7.	Prefer one controller per capability or per related RPC group, not one giant controller for the entire service.
	8.	Large files are acceptable only when they still represent one cohesive responsibility. Size alone is not the only signal, but mixed responsibilities are always a problem.

Explicit anti-patterns

Avoid these:
	•	one giant <domain>.grpc.controller.ts containing every RPC
	•	one giant <domain>.service.ts containing every flow
	•	one giant repository managing every persistence concern in one file
	•	giant utils/ files containing hidden business rules
	•	scattering domain policy across controllers and adapters

⸻

Contracts and Communication

Source of truth

Transport contracts are explicit and versioned.

Rules:
	1.	Use protobuf contracts as the source of truth for synchronous service communication.
	2.	Use package naming such as <domain>.v1.
	3.	Regenerate generated artifacts when protos change.
	4.	Never manually edit generated files.
	5.	Introduce breaking changes through explicit versioning, not silent changes.

Preferred communication:
	•	gRPC for sync service-to-service calls
	•	business events for async integration when justified

Do not expose GraphQL from this service by default.

gRPC implementation rule

A single proto service does not require a single controller class.

If the proto contract groups many RPCs under one service, the NestJS implementation may still split them across multiple controllers by responsibility.

This is preferred when it keeps controllers thin and cohesive.

⸻

Validation Rules

Validation happens in layers:
	•	transport/input shape validation at boundary
	•	domain truth validation inside service logic

Rules:
	1.	Do not trust upstream validation as final truth.
	2.	Validate domain-critical invariants inside this service.
	3.	Keep validation close to the module that owns the behavior.
	4.	Avoid duplicated validation logic across many files without reason.
	5.	Do not confuse DTO validation with domain validation.
	6.	Do not move domain truth into generic pipes, decorators, or transport-only helpers.

⸻

Persistence Rules

This service may own persistence only for its own domain data.

Rules:
	1.	No direct reads/writes to another service tables.
	2.	No cross-service foreign keys.
	3.	No shared domain tables managed by multiple services.
	4.	Use service-owned schema/database boundaries.
	5.	Keep persistence concerns in infrastructure repositories or adapters, not in controllers.
	6.	Do not treat ORM models as domain truth by default.
	7.	Repositories should be capability-aligned where that improves clarity.

⸻

API Design Rules

Keep handlers/controllers thin.

Controllers or transport handlers may:
	•	parse input
	•	delegate to application/use-case logic
	•	map transport responses
	•	perform transport-safe error mapping when needed

Controllers or transport handlers must not:
	•	hold complex business logic inline
	•	implement persistence logic directly
	•	contain domain policy scattered across many handlers
	•	become giant catch-all files for unrelated behaviors

Keep core domain rules in dedicated capability modules, not in transport glue.

Preferred controller split

Prefer controllers such as:
	•	<capability-a>.grpc.controller.ts
	•	<capability-b>.grpc.controller.ts
	•	<capability-c>.grpc.controller.ts
	•	health.grpc.controller.ts

Do not force all RPCs into one generic controller if that reduces cohesion.

⸻

Application Design Rules
	1.	Prefer one use case per meaningful flow when the flow is non-trivial.
	2.	Keep orchestration explicit and readable.
	3.	Do not create a giant application service with dozens of unrelated methods.
	4.	Use ports/interfaces only where they create a real boundary, such as repositories, external clients, publishers, or infrastructure adapters.
	5.	Avoid enterprise theater such as unnecessary command buses, handler forests, or mapper layers without a real shape mismatch.
	6.	If a use case is tiny and strongly cohesive with another one, keep the design simple; do not split mechanically.

⸻

Module Composition Rules

The root domain module should act as a composition root for smaller capability modules, not as a giant implementation file.

Preferred pattern:
	•	root domain module imports smaller capability modules
	•	each capability module owns its own controllers/providers
	•	shared internals should be shared deliberately, not through uncontrolled cross-imports

Do not place all providers directly into one massive root module unless the service is still genuinely small.

⸻

Error Handling Rules
	1.	Use framework-native patterns before custom error frameworks.
	2.	Return safe error messages without leaking sensitive internals.
	3.	Map internal errors to transport errors deliberately and consistently.
	4.	Avoid giant custom error abstraction layers unless recurring complexity justifies them.
	5.	Keep error handling consistent across capabilities.

⸻

Observability Rules

Minimum expectations:
	•	structured logs
	•	correlation ID propagation
	•	health checks
	•	measurable success/failure paths

Rules:
	1.	Logs must be clear, human-friendly, and in English.
	2.	Log lines should use consistent prefixes for fast triage.
	3.	Never log secrets, raw credentials, tokens, or sensitive payloads.
	4.	Important flows should be traceable.
	5.	Observability must not depend on giant generic services to work.

⸻

Configuration Rules
	1.	All runtime configuration must come from environment variables.
	2.	Configuration must be validated centrally.
	3.	Avoid ad hoc process.env reads across many files.
	4.	Document service variables in the local .env.example.
	5.	Keep timeouts, retries, feature flags, and service-specific settings centralized and typed where possible.

⸻

Docker Rules

This service must have:
	•	its own Dockerfile
	•	deterministic build/install steps
	•	environment-based configuration
	•	independently runnable image

Prefer multi-stage builds where supported.

⸻

Testing Rules

This service requires strong test coverage for risky and business-critical paths.

Prioritize tests for:
	•	core domain flows
	•	success/failure behavior
	•	persistence-sensitive behavior
	•	contract-sensitive behavior
	•	important lifecycle transitions
	•	edge cases that protect domain truth

Additional rules:
	1.	Keep tests close to the capability they protect.
	2.	Prefer capability-focused tests over giant service-wide test files.
	3.	Test dangerous or business-critical flows directly.
	4.	Do not add test architecture more complex than the production code it protects.

⸻

TypeScript Export Rules

For TypeScript folders in this service:
	1.	Use index.ts as folder entrypoints for re-exports, except generated folders.
	2.	Prefer imports through folder entrypoints rather than deep file-path imports.
	3.	Do not manually edit generated code folders.
	4.	Do not build a maze of barrel exports that hides ownership.
	5.	Keep exports boring and predictable.

⸻

AI Agent Rules

When modifying this service, follow these rules:
	1.	Preserve ownership of domain truth in this service.
	2.	Do not move domain logic to gateway or unrelated services.
	3.	Keep contracts explicit and versioned.
	4.	Never edit generated files manually.
	5.	Do not introduce cross-service DB coupling.
	6.	Keep core logic centralized and auditable.
	7.	Keep logs useful and safe, with no secrets.
	8.	Prefer simple, explicit code over enterprise ceremony.
	9.	Split by capability when files or modules become mixed-responsibility buckets.
	10.	Do not solve file growth by adding more unrelated methods to generic files.
	11.	Do not create speculative modules, abstractions, or layers without a real current need.
	12.	Preserve clear ownership between transport, application, domain, and infrastructure code.

⸻

Decision Heuristics

If in doubt, choose the option that preserves:
	•	domain ownership clarity
	•	explicit contracts
	•	service independence
	•	testability
	•	incident-debuggability
	•	local reasoning
	•	file/module cohesion

Prefer:
	•	capability-based modules over giant generic files
	•	one cohesive use case over catch-all services
	•	thin controllers over transport-heavy logic
	•	strong boundaries over short-term convenience
	•	simple flows over speculative abstraction

⸻

Final Rule

This service is the authority for its own domain in Axulith.

Any implementation that weakens service boundaries, leaks sensitive data, spreads domain ownership across services, or collapses unrelated capabilities into giant generic files is architecturally incorrect.


## Service-Specific Notes

### Service name
`auth-service`

### Domain owned by this service
- identity verification
- credential validation
- token issuance and verification
- session lifecycle

### This service must not own
- user profile domain truth
- business authorization policies of unrelated domains

### Main capability modules expected here
- `login`
- `sessions`
- `tokens`
- `credentials`
- `identity`
- `health`

### Important flows to protect with tests
- login success and failure
- refresh token rotation and revocation
- session invalidation
- access token verification

### Additional constraints
- never log tokens, passwords, or sensitive credential payloads
- keep token and session security rules centralized and auditable