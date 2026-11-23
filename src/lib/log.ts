// Structured server-side error logging. Deliberately dependency-free for
// now — swap the console.error body for a real provider (e.g. Sentry via
// the Vercel Marketplace) if/when one is wired up; every call site already
// goes through this one function.
export function logError(context: string, error: unknown, extra?: Record<string, unknown>) {
  console.error(
    JSON.stringify({
      level: "error",
      context,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      ...extra,
      time: new Date().toISOString(),
    }),
  );
}
