/**
 * Optional shared contract for application environment values.
 *
 * Applications own their additional properties, deployment
 * semantics, and environment-specific configuration.
 */
export interface BaseEnvironment {
  /** Whether the application treats this environment as production-like. */
  readonly production: boolean;

  /** Application version supplied by the consumer environment configuration. */
  readonly version: string;
}
