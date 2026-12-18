"use client";

import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Segmented, Select } from "@/components/ui";
import { api } from "@/lib/client/api";
import { InviteResultBox } from "@/components/team/InviteResultBox";
import type { InviteResult } from "@/types/team";
import type { SourceOption } from "@/types/partners";
import { t } from "@/lib/shared/i18n";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface CompanyDraft {
  name: string;
  email: string;
  source: string;
}

export function CreateCompany({ onCreate, draft }: { onCreate: (b: Record<string, unknown>) => Promise<Record<string, unknown> | null>; draft?: CompanyDraft | null }) {
  const [name, setName] = useState(draft?.name ?? "");
  const [email, setEmail] = useState(draft?.email ?? "");
  const [source, setSource] = useState(draft?.source ?? "");
  const [sources, setSources] = useState<SourceOption[]>([]);

  useEffect(() => {
    let alive = true;
    api<{ sources: SourceOption[] }>("/api/admin/partners?only=sources")
      .then((d) => alive && setSources(d.sources))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const [market, setMarket] = useState<"ua" | "pl">("ua");
  const [result, setResult] = useState<InviteResult | null>(null);
  const [problem, setProblem] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setProblem(t("Вкажіть назву компанії."));
    if (!EMAIL_RE.test(email.trim())) return setProblem(t("Вкажіть пошту адміністратора компанії."));
    setProblem("");
    const r = await onCreate({ action: "createCompany", name, email: email.trim(), market, source });
    if (r && typeof r.url === "string") {
      setName("");
      setEmail("");
      setSource("");
      setResult(r as unknown as InviteResult);
    }
  }

  return (
    <section className="card mb-5 p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{t("Нова компанія")}</h2>
      <form onSubmit={submit} noValidate className="mt-3 flex flex-wrap items-end gap-3">
        <label className="min-w-56 flex-1">
          <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Назва")}</span>
          <input className="input w-full" required aria-invalid={problem.includes(t("назву"))} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="min-w-56 flex-1">
          <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Пошта адміністратора")}</span>
          <input className="input w-full" type="email" autoComplete="off" required aria-invalid={problem.includes(t("пошту"))} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <Segmented
          className="min-w-56"
          label={t("Ринок і мова")}
          value={market}
          onChange={setMarket}
          options={[
            { value: "ua", label: t("Україна") },
            { value: "pl", label: t("Польща") },
          ]}
        />
        <div className="min-w-56 flex-1">
          <span className="mb-1.5 block text-[13px] font-medium text-ink">{t("Звідки прийшла")}</span>
          <Select label={t("Звідки прийшла")} value={source} onChange={setSource} options={[{ value: "", label: t("Сама") }, ...sources]} />
        </div>
        <Button type="submit">
          <Plus className="size-4" /> {t("Створити і надіслати запрошення")}
        </Button>
      </form>
      {problem && <p role="alert" className="mt-2 text-sm font-bold text-bad">{problem}</p>}
      {result && <InviteResultBox result={result} note={t("Адміністратор сам створить команди й запросить керівників і менеджерів.")} />}
    </section>
  );
}
