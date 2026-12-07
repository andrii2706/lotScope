"use client";

import { CircleCheck, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui";
import { MAX_TEMPLATES, TEMPLATE_VARS, templateVarLabel, templatesOf } from "@/lib/shared/templates";
import { t } from "@/lib/shared/i18n";
import type { MessageTemplate } from "@/types/report";

export function TemplatesEditor({ saved, onSave }: { saved: MessageTemplate[]; onSave: (list: MessageTemplate[]) => Promise<void> | void }) {
  const [list, setList] = useState<MessageTemplate[]>(() => templatesOf(saved));
  const [dirty, setDirty] = useState(false);
  const [done, setDone] = useState(false);
  const [focus, setFocus] = useState<{ i: number; el: HTMLTextAreaElement } | null>(null);

  const edit = (i: number, patch: Partial<MessageTemplate>) => {
    setList((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    setDirty(true);
    setDone(false);
  };
  const insert = (v: string) => {
    if (!focus) return;
    const { i, el } = focus;
    const token = `{${v}}`;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    edit(i, { body: el.value.slice(0, start) + token + el.value.slice(end) });
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    }, 0);
  };

  return (
    <div>
      <p className="mb-3 text-sm text-muted">{t("Змінні підставляються з картки клієнта. Поставте курсор у текст і натисніть на змінну, щоб вставити її.")}</p>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {TEMPLATE_VARS.map((v) => (
          <button
            key={v}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(v)}
            disabled={!focus}
            className="rounded-md border border-line2 px-2 py-1 font-mono text-xs enabled:hover:bg-panel2 disabled:opacity-50"
          >
            {`{${v}}`} <span className="font-sans text-muted">· {templateVarLabel(v)}</span>
          </button>
        ))}
      </div>
      <ul className="space-y-3">
        {list.map((tpl, i) => (
          <li key={tpl.id} className="rounded-xl border border-line p-3">
            <div className="flex items-center gap-2">
              <input className="input w-full !min-h-9 !font-semibold" value={tpl.title} maxLength={60} onChange={(e) => edit(i, { title: e.target.value })} aria-label={t("Назва шаблону")} />
              <button
                type="button"
                aria-label={t("Видалити шаблон «{v0}»", { v0: tpl.title })}
                onClick={() => {
                  setList((prev) => prev.filter((_, j) => j !== i));
                  setFocus(null);
                  setDirty(true);
                }}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-faint hover:bg-bad-bg hover:text-bad"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
            <textarea
              className="textarea w-full mt-2 min-h-20 !text-sm"
              value={tpl.body}
              maxLength={1000}
              aria-label={t("Текст шаблону")}
              onFocus={(e) => setFocus({ i, el: e.currentTarget })}
              onChange={(e) => edit(i, { body: e.target.value })}
            />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {list.length < MAX_TEMPLATES && (
          <Button
            variant="secondary"
            onClick={() => {
              setList((prev) => [...prev, { id: `t${Date.now().toString(36)}`, title: t("Новий шаблон"), body: "" }]);
              setDirty(true);
            }}
          >
            <Plus className="size-4" /> {t("Додати шаблон")}
          </Button>
        )}
        <Button
          disabled={!dirty}
          onClick={async () => {
            await onSave(list.filter((x) => x.title.trim() && x.body.trim()));
            setDirty(false);
            setDone(true);
          }}
        >
          <CircleCheck className="size-4" /> {t("Зберегти шаблони")}
        </Button>
        {done && <span className="text-sm font-semibold text-good">{t("Збережено")}</span>}
      </div>
    </div>
  );
}
