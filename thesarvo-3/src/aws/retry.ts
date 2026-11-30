/** Runs an S3 call again, waiting a little longer each time: a publish must not fail on one connection timeout. */
export async function retry<T>(work: () => Promise<T>, attempts = 5, delayMs = 500): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try { return await work() } catch (err) { if (attempt >= attempts) throw err; await new Promise((r) => setTimeout(r, attempt * delayMs)) }
  }
}
