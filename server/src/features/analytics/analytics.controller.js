import crypto from "crypto";

import {
  trackEvent,
} from "../../jobs/analytics/analytics.events.js";

import {
  parseDeviceInfo,
} from "../../shared/utils/deviceInfo.js";

// The database columns have a maximum length.
const limit = (value, max) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;

function getCountry(req) {
  const headerCountry =
    req.headers["x-vercel-ip-country"] ||
    req.headers["cf-ipcountry"] ||
    req.headers["x-country"];

  if (!headerCountry) return null;

  const value = String(headerCountry).trim();
  return value ? value.toUpperCase() : null;
}

/**
 * A portfolio that calls PortOS from its own server sends the visitor's details in
 * the body (user_agent, country, referrer). Without them the request itself is the visitor.
 */
function buildTrackingMeta(req, extra = {}) {
  const body = req.body || {};
  const fromServer = Boolean(limit(body.user_agent, 500));

  const userAgent = fromServer
    ? limit(body.user_agent, 500)
    : limit(req.headers["user-agent"], 500) || "";
  const country = fromServer
    ? limit(body.country, 2)?.toUpperCase() || null
    : getCountry(req);
  const referrer = limit(
    fromServer ? body.referrer : req.headers.referer || req.headers.referrer,
    500
  );
  const ip_address = fromServer
    ? null // it would be the address of the portfolio's server
    : req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.socket?.remoteAddress ||
      req.ip ||
      null;

  return {
    session_id: limit(body.session_id, 255) || crypto.randomUUID(),
    visitor_id: limit(body.visitor_id, 255),
    path: limit(body.path, 500) || req.originalUrl || null,
    referrer,
    source: limit(body.source, 100) || (referrer ? "referral" : "direct"),
    country,
    ip_address,
    user_agent: userAgent,
    ...parseDeviceInfo(userAgent),
    ...extra,
  };
}

export const trackPortfolioVisit = async (req, res) => {
  try {
    const user = req.apiUser;

    await trackEvent("trackPortfolioVisit", {
      user_id: user.id,
      ...buildTrackingMeta(req, {
        metadata: req.body.metadata || null,
      }),
    });

    return res.status(200).json({
      success: true,
      message: "Portfolio visit tracked",
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

export const trackGithubClick = async (req, res) => {
  try {
    const user = req.apiUser;

    await trackEvent(
      "githubClick",
      {
        user_id: user.id,
        ...buildTrackingMeta(req, {
          project_id: req.body.project_id || null,
          project_slug: req.body.project_slug || null,
          metadata: req.body.metadata || null,
        }),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Github click tracked",
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

export const trackLiveDemoClick = async (req, res) => {
  try {
    const user = req.apiUser;

    await trackEvent(
      "liveDemoClick",
      {
        user_id: user.id,
        ...buildTrackingMeta(req, {
          project_id: req.body.project_id || null,
          project_slug: req.body.project_slug || null,
          metadata: req.body.metadata || null,
        }),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Live demo click tracked",
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

export const trackResumeDownload = async (req, res) => {
  try {
    const user = req.apiUser;

    await trackEvent(
      "resumeDownload",
      {
        user_id: user.id,
        ...buildTrackingMeta(req, {
          metadata: req.body.metadata || null,
        }),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Resume download tracked",
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

export const trackProjectClick = async (req, res) => {
  try {
    const user = req.apiUser;

    await trackEvent(
      "projectClick",
      {
        user_id: user.id,
        ...buildTrackingMeta(req, {
          project_id: req.body.project_id || null,
          project_slug: req.body.project_slug || null,
          metadata: req.body.metadata || null,
        }),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Project click tracked",
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

export const trackContactSubmission = async (req, res) => {
  try {
    const user = req.apiUser;

    await trackEvent(
      "contactSubmission",
      {
        user_id: user.id,
        ...buildTrackingMeta(req, {
          metadata: req.body.metadata || null,
        }),
      }
    );

    return res.status(200).json({
      success: true,
      message: "Contact submission tracked",
    });
  } catch (error) {
    console.log(error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};
