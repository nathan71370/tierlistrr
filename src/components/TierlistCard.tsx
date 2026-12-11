"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Trash2 } from "lucide-react";
import { deleteTierlist } from "@/lib/actions";
import type { TierlistSummary } from "@/lib/data";

export function TierlistCard({
  list,
  currentUserId,
}: {
  list: TierlistSummary;
  currentUserId: string | null;
}) {
  const t = useTranslations("home");
  const tcard = useTranslations("card");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [pending, start] = useTransition();
  const isOwner = Boolean(currentUserId && list.ownerId === currentUserId);

  const fmt = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-transparent bg-surface transition-colors hover:border-ink">
      {isOwner ? (
        <button
          onClick={() => {
            if (confirm(tcard("deleteConfirm", { title: list.title }))) {
              start(() => {
                deleteTierlist(list.id);
              });
            }
          }}
          disabled={pending}
          aria-label={tc("delete")}
          className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-paper text-muted opacity-0 transition group-hover:opacity-100 hover:text-danger focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
        >
          <Trash2 size={15} />
        </button>
      ) : null}

      <Link href={`/t/${list.slug}`} className="flex flex-1 flex-col">
        <div className="flex h-28 items-center gap-2 overflow-hidden bg-sunk px-4">
          {list.thumbs.length > 0 ? (
            list.thumbs.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={src}
                alt=""
                className="h-16 w-16 shrink-0 rounded-[10px] object-cover"
              />
            ))
          ) : (
            <span className="caption">{t("emptyThumbs")}</span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-4">
          <h3 className="display text-[21px] text-ink">{list.title}</h3>
          {list.ownerLabel ? (
            <p className="caption">{t("by", { name: list.ownerLabel })}</p>
          ) : null}
          {list.description ? (
            <p className="line-clamp-2 text-sm text-muted">
              {list.description}
            </p>
          ) : null}
          <div className="mt-auto flex items-center justify-between pt-3">
            <span className="caption">{t("items", { count: list.itemCount })}</span>
            <span className="text-xs text-muted tabular-nums">{fmt.format(list.updatedAt)}</span>
          </div>
        </div>
      </Link>
    </div>
  );
}
