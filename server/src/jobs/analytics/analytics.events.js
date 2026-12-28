import { prisma } from "../../config/db.js";

import { analyticsQueue } from "./analytics.queue.js";

// Every event adds one row to the history and raises one total of the dashboard.
const EVENTS = {
  trackPortfolioVisit: { type: "portfolio_visit", total: "total_visit" },
  githubClick: { type: "github_click", total: "github_clicks" },
  liveDemoClick: { type: "live_demo_click", total: "live_demo_clicks" },
  resumeDownload: { type: "resume_download", total: "resume_download" },
  projectClick: { type: "project_click", total: "project_clicks" },
  contactSubmission: { type: "contact_submission", total: "contact_submissions" },
};

/**
 * Records an analytics event.
 * Vercel has no always-on worker that could empty the queue, so there the event
 * is saved right away. Everywhere else it goes through the queue.
 */
export async function trackEvent(name, data) {
  if (process.env.VERCEL) {
    await saveAnalyticsEvent(name, data);
    return;
  }

  await analyticsQueue.add(name, data, {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
  });
}

export async function saveAnalyticsEvent(name, data = {}) {
  const event = EVENTS[name];
  const { user_id } = data;

  if (!event || !user_id) {
    console.log(`Analytics event ignored: ${name}`);
    return;
  }

  const isNewVisitor =
    name === "trackPortfolioVisit" && (await ensureVisitorSession(data));

  const totals = [event.total, ...(isNewVisitor ? ["unique_visitor"] : [])];

  await prisma.dashboard.upsert({
    where: { user_id },
    create: {
      user_id,
      ...Object.fromEntries(totals.map((total) => [total, 1])),
    },
    update: Object.fromEntries(
      totals.map((total) => [total, { increment: 1 }])
    ),
  });

  await createAnalyticsEntry(data, event.type);
}

async function ensureVisitorSession(data) {
  const {
    user_id,
    visitor_id,
    session_id,
    source,
    country,
    device_type,
    browser,
    os,
  } = data;

  if (!visitor_id) {
    return false;
  }

  const existing = await prisma.visitorSession.findUnique({
    where: {
      user_id_visitor_id: {
        user_id,
        visitor_id,
      },
    },
  });

  if (existing) {
    await prisma.visitorSession.update({
      where: {
        user_id_visitor_id: {
          user_id,
          visitor_id,
        },
      },
      data: {
        session_id,
        source,
        country,
        device_type,
        browser,
        os,
        last_seen: new Date(),
      },
    });

    return false;
  }

  try {
    await prisma.visitorSession.create({
      data: {
        user_id,
        visitor_id,
        session_id,
        source,
        country,
        device_type,
        browser,
        os,
      },
    });
  } catch (error) {
    // Two visits of the same new visitor can arrive at the same moment.
    if (error.code === "P2002") return false;
    throw error;
  }

  return true;
}

async function createAnalyticsEntry(data, type) {
  const {
    user_id,
    session_id,
    visitor_id,
    path,
    referrer,
    source,
    country,
    device_type,
    browser,
    os,
    project_id,
    project_slug,
    user_agent,
    ip_address,
    metadata,
    timestamp,
  } = data;

  await prisma.dashboardAnalytics.create({
    data: {
      user_id,
      type,
      session_id: session_id || null,
      visitor_id: visitor_id || null,
      path: path || null,
      referrer: referrer || null,
      source: source || null,
      country: country || null,
      device_type: device_type || null,
      browser: browser || null,
      os: os || null,
      project_id: project_id || null,
      project_slug: project_slug || null,
      user_agent: user_agent || null,
      ip_address: ip_address || null,
      metadata: metadata || undefined,
      created_at: timestamp ? new Date(timestamp) : undefined,
    },
  });
}
