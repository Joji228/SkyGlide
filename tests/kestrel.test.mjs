// Run the same suite against the alternate map in an isolated test worker.
globalThis.location={search:'?map=kestrel'}
await import('./flight.test.mjs')
