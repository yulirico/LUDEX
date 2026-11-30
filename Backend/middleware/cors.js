function isSameOriginRequest(origin, host, forwardedHost) {
  const originHostMatch = typeof origin === 'string'
    ? /^https?:\/\/([^/?#]+)$/i.exec(origin)
    : null;
  if (!originHostMatch) return false;

  const originHost = originHostMatch[1].toLowerCase();
  const requestHosts = [host, forwardedHost && forwardedHost.split(',')[0].trim()];
  return requestHosts.some(requestHost =>
    requestHost && requestHost.toLowerCase() === originHost
  );
}

module.exports = { isSameOriginRequest };
