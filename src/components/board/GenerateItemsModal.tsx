"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Sparkles, Loader2 } from "lucide-react";
import { generateItems } from "@/lib/actions";
import { Modal } from "@/components/ui/Modal";
import { Button, chipClasses } from "@/components/ui/Button";
import { Label, Input } from "@/components/ui/Field";
import { cn } from "@/lib/utils";

const COUNTS = [8, 12, 16];

export function GenerateItemsModal({
  tierlistId,
  defaultTopic,
  open,
  onClose,
  onSaved,
}: {
  tierlistId: string;
  defaultTopic: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("generate");
  const tc = useTranslations("common");
  const [topic, setTopic] = useState(defaultTopic);
  const [count, setCount] = useState(12);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function run() {
    setError(null);
    start(async () => {
      try {
        await generateItems(tierlistId, topic, count);
        onSaved();
        onClose();
      } catch {
        setError(t("error"));
      }
    });
  }

  return (
    <Modal open={open} onClose={onClose} title={t("title")}>
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-muted">
          {t.rich("intro", { b: (c) => <strong>{c}</strong> })}
        </p>

        <div>
          <Label htmlFor="ai-topic">{t("topicLabel")}</Label>
          <Input
            id="ai-topic"
            value={topic}
            autoFocus
            onChange={(e) => setTopic(e.target.value)}
            placeholder={t("topicPlaceholder")}
          />
        </div>

        <div>
          <Label>{t("countLabel")}</Label>
          <div className="flex gap-2">
            {COUNTS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCount(c)}
                aria-pressed={count === c}
                className={cn(chipClasses(count === c), "flex-1 tabular-nums")}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <p className="rounded-[10px] bg-sunk px-3.5 py-2.5 text-sm font-semibold text-danger">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs text-muted">{t("note")}</span>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
              {tc("cancel")}
            </Button>
            <Button type="button" onClick={run} disabled={pending || !topic.trim()}>
              {pending ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> {t("generating")}
                </>
              ) : (
                <>
                  <Sparkles size={16} /> {t("generate")}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
