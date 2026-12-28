// Reads the device, browser and system from a User-Agent header.
// iPhones and iPads also say "Mac OS X" and Android tablets also say "Android",
// so the more specific names are checked first.
export function parseDeviceInfo(userAgent = "") {
  const ua = userAgent.toLowerCase();

  let device_type = "desktop";
  if (/ipad|tablet/.test(ua) || (ua.includes("android") && !ua.includes("mobile"))) device_type = "tablet";
  else if (/mobile|iphone|android/.test(ua)) device_type = "mobile";

  let browser = "unknown";
  if (/edg(e|a|ios)?\//.test(ua)) browser = "edge";
  else if (/chrome\/|crios\//.test(ua)) browser = "chrome";
  else if (/firefox\/|fxios\//.test(ua)) browser = "firefox";
  else if (ua.includes("safari/")) browser = "safari";

  let os = "unknown";
  if (ua.includes("windows")) os = "windows";
  else if (/iphone|ipad|ipod/.test(ua)) os = "ios";
  else if (ua.includes("android")) os = "android";
  else if (/mac os|macintosh/.test(ua)) os = "macos";
  else if (ua.includes("linux")) os = "linux";

  return { device_type, browser, os };
}
