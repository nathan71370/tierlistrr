import Link from "next/link";
import { HeaderAuth } from "@/components/auth/HeaderAuth";
import { HeaderTools } from "@/components/HeaderTools";

/** `homeHref`: where the home button leads; pages give it to signed-in people only. */
export function SiteHeader({ homeHref }: { homeHref?: string | null }) {
  return (
    <header className="mx-auto flex w-full max-w-[860px] items-center justify-between gap-3 px-4 pt-5 sm:px-5 sm:pt-7">
      <Link href="/" className="wordmark max-sm:text-[22px]">
        Tierlistrr
      </Link>
      <div className="flex min-w-0 items-center gap-2">
        <HeaderAuth />
        <HeaderTools homeHref={homeHref} />
      </div>
    </header>
  );
}
