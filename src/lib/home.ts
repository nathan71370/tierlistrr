type Env = Record<string, string | undefined>;

/**
 * Where the home button of the header leads (a start page listing your apps);
 * no button without it. Throws on anything but an http(s) address.
 */
export function readHomeUrl(env: Env): string | null {
  const url = env.HOME_URL?.trim();
  if (!url) return null;
  if (!/^https?:\/\/[^/]/.test(url)) {
    throw new Error("[tierlistrr] HOME_URL must be an http(s) URL, e.g. https://start.example.com");
  }
  return url;
}
