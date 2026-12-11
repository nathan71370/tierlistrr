"use client";

// An inline script that runs while the HTML is parsed, before the first paint.
// "text/plain" on the client: React never executes scripts it renders there,
// and warns about them.
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
