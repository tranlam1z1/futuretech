/** A host an administrator may approve: a real domain name, nothing else. */
export function normalizeHost(input: string): string | null {
  const host = input.trim().toLowerCase().replace(/\.$/, '');
  if (!/^[a-z0-9.-]+$/.test(host)) return null;
  const labels = host.split('.');
  if (labels.length < 2 || host === 'localhost') return null;
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) return null;
    if (label.startsWith('-') || label.endsWith('-')) return null;
  }
  // 127.0.0.1, 10.0.0.5: an address is not a name, and a last label of digits is never a TLD.
  if (/^\d+$/.test(labels[labels.length - 1]!)) return null;
  return host;
}

/** The host of an https link, or `null` for anything else (other schemes, ports, credentials). */
export function hostOf(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  return normalizeHost(url.hostname);
}

export interface HostEntry {
  host: string;
  /** Also approve every subdomain of `host`. */
  subdomains: boolean;
}

/** Nothing is allowed until an administrator lists it. */
export function isAllowed(link: string, entries: readonly HostEntry[]): boolean {
  const host = hostOf(link);
  if (!host) return false;
  return entries.some((e) => host === e.host || (e.subdomains && host.endsWith(`.${e.host}`)));
}
