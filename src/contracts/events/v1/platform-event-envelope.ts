/**
 * Platform NATS event envelope — source of truth (no runtime dependencies).
 * JSON Schema: platform-event-envelope.schema.json (same rules).
 *
 * Microservices must publish only through {@link assertPlatformEventEnvelope}
 * or the factory helpers; do not hand-roll objects or call NATS publish with raw JSON.
 */

export const PLATFORM_EVENT_TYPE_PATTERN =
  /^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)+$/;

export const PLATFORM_EVENT_LEVELS = [
  'info',
  'success',
  'warning',
  'error',
] as const;
export type PlatformEventLevel = (typeof PLATFORM_EVENT_LEVELS)[number];

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type BaseFields = {
  v: 1;
  service: string;
  level: PlatformEventLevel;
  title: string;
  description: string;
  eventType: string;
  payload?: unknown;
};

export type PrivatePlatformEventEnvelope = BaseFields & {
  visibility: 'private';
};

export type PublicPlatformEventEnvelope = BaseFields & {
  visibility: 'public';
  recipientSubject: string;
};

export type PlatformEventEnvelope =
  | PrivatePlatformEventEnvelope
  | PublicPlatformEventEnvelope;

/* ------------------------------------------------------------------ */
/*  Validation helpers                                                 */
/* ------------------------------------------------------------------ */

export class PlatformEventEnvelopeValidationError extends Error {
  override readonly name = 'PlatformEventEnvelopeValidationError';
}

export type SafeParsePlatformEventEnvelopeResult =
  | { success: true; data: PlatformEventEnvelope }
  | { success: false; error: { message: string } };

function fail(message: string): never {
  throw new PlatformEventEnvelopeValidationError(message);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function assertAllowedKeys(
  rec: Record<string, unknown>,
  allowed: readonly string[],
): void {
  const set = new Set(allowed);
  for (const key of Object.keys(rec)) {
    if (!set.has(key)) {
      fail(`Unexpected property: ${key}`);
    }
  }
}

function str(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    fail(`Field "${field}" must be a non-empty string`);
  }
  return value.trim();
}

function parseV(raw: unknown): 1 {
  if (raw === undefined || raw === 1) return 1;
  fail('Field "v" must be 1 when provided');
}

function parseLevel(value: unknown): PlatformEventLevel {
  if (
    typeof value !== 'string' ||
    !(PLATFORM_EVENT_LEVELS as readonly string[]).includes(value)
  ) {
    fail(`Field "level" must be one of: ${PLATFORM_EVENT_LEVELS.join(', ')}`);
  }
  return value as PlatformEventLevel;
}

function parseEventType(value: unknown): string {
  const s = str(value, 'eventType');
  if (!PLATFORM_EVENT_TYPE_PATTERN.test(s)) {
    fail('eventType must match domain.fact (lowercase segments, e.g. user.created)');
  }
  return s;
}

/* ------------------------------------------------------------------ */
/*  Shared base-field parser                                           */
/* ------------------------------------------------------------------ */

function parseBaseFields(input: Record<string, unknown>): BaseFields {
  const v = parseV(input.v);
  const service = str(input.service, 'service');
  const level = parseLevel(input.level);
  const title = str(input.title, 'title');
  const description = str(input.description, 'description');
  const eventType = parseEventType(input.eventType);

  const out: BaseFields = { v, service, level, title, description, eventType };
  if (input.payload !== undefined) out.payload = input.payload;
  return out;
}

const PRIVATE_KEYS = [
  'v',
  'visibility',
  'service',
  'level',
  'title',
  'description',
  'eventType',
  'payload',
] as const;

const PUBLIC_KEYS = [
  ...PRIVATE_KEYS,
  'recipientSubject',
] as const;

/* ------------------------------------------------------------------ */
/*  Internal parser                                                    */
/* ------------------------------------------------------------------ */

function parsePlatformEventEnvelopeInternal(
  input: unknown,
): PlatformEventEnvelope {
  if (!isPlainObject(input)) fail('Envelope must be a plain JSON object');

  const { visibility } = input;

  if (visibility === 'private') {
    assertAllowedKeys(input, PRIVATE_KEYS);
    return { ...parseBaseFields(input), visibility: 'private' };
  }

  if (visibility === 'public') {
    assertAllowedKeys(input, PUBLIC_KEYS);
    const recipientSubject = str(input.recipientSubject, 'recipientSubject');
    return { ...parseBaseFields(input), visibility: 'public', recipientSubject };
  }

  fail('Field "visibility" must be "private" or "public"');
}

/* ------------------------------------------------------------------ */
/*  Public API                                                         */
/* ------------------------------------------------------------------ */

/** Parse and normalize (sets v = 1). Throws on failure. */
export function assertPlatformEventEnvelope(
  input: unknown,
): PlatformEventEnvelope {
  return parsePlatformEventEnvelopeInternal(input);
}

export function safeParsePlatformEventEnvelope(
  input: unknown,
): SafeParsePlatformEventEnvelopeResult {
  try {
    return { success: true, data: parsePlatformEventEnvelopeInternal(input) };
  } catch (e) {
    const message =
      e instanceof PlatformEventEnvelopeValidationError
        ? e.message
        : e instanceof Error
          ? e.message
          : String(e);
    return { success: false, error: { message } };
  }
}

export function buildPrivatePlatformEvent(args: {
  service: string;
  level: PlatformEventLevel;
  title: string;
  description: string;
  eventType: string;
  payload?: unknown;
}): PlatformEventEnvelope {
  return assertPlatformEventEnvelope({ visibility: 'private', ...args });
}

export function buildPublicPlatformEvent(args: {
  service: string;
  level: PlatformEventLevel;
  title: string;
  description: string;
  recipientSubject: string;
  eventType: string;
  payload?: unknown;
}): PlatformEventEnvelope {
  return assertPlatformEventEnvelope({ visibility: 'public', ...args });
}

/** UTF-8 JSON bytes; input is re-validated. */
export function encodePlatformEventEnvelope(
  envelope: PlatformEventEnvelope,
): Uint8Array {
  const validated = assertPlatformEventEnvelope(envelope);
  return new TextEncoder().encode(JSON.stringify(validated));
}
