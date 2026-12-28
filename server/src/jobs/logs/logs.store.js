import { prisma } from "../../config/db.js";

import { logsQueue } from "./logs.queue.js";

// Fields and link parameters that must never be stored in a log.
const SECRET_FIELD = /token|secret|password|api_?key|authorization|cookie|^code$/i;
const SECRET_PARAM = /([?&](?:code|state|[^=&]*(?:token|secret|password|key)[^=&]*)=)[^&]*/gi;
const REMOVED = "[removed]";

/** Returns a copy of the log entry without tokens, API keys and passwords. */
export function removeSecrets(entry) {
  const copy = JSON.parse(
    JSON.stringify(entry, (field, value) =>
      typeof value === "string" && SECRET_FIELD.test(field) ? REMOVED : value
    )
  );

  copy.route = copy.route?.replace(SECRET_PARAM, `$1${REMOVED}`);

  return copy;
}

/**
 * Records one API request.
 * Vercel has no always-on worker that could empty the queue, so there the log is
 * saved right away. Everywhere else it goes through the queue.
 */
export async function recordRequest(entry) {
  if (process.env.VERCEL) {
    await saveRequestLog(entry);
    return;
  }

  await logsQueue.add("storeApiLog", removeSecrets(entry), {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 500,
  });
}

export async function saveRequestLog(entry) {
  await prisma.logs.create({ data: toLogRow(entry) });
}

/** The database row of a log entry. An empty JSON column needs undefined, not null. */
export function toLogRow(entry) {
  const log = removeSecrets(entry);

  return {
    user_id: log.user_id || null,
    api_key_id: log.api_key_id || null,
    route: log.route?.slice(0, 255),
    method: log.method,
    status_code: log.status_code,
    request_data: log.request_data ?? undefined,
    response_data: log.response_data ?? undefined,
    ip_address: log.ip_address,
    response_time: log.response_time,
    created_at: log.timestamp ? new Date(log.timestamp) : undefined,
  };
}
