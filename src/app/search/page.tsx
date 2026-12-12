"use client";

import { AUCTIONS, SEARCHABLE } from "@/lib/shared/auctions";
import { Combobox } from "@/components/ui/Combobox";
import { canonicalMake, canonicalModel } from "@/lib/shared/cars";
import { useMakes, useModels } from "@/lib/client/cars";
import { Search, SlidersHorizontal } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button, Field, PageLoader, Notice, NumberInput, OutLink, PageHeader, Select } from "@/components/ui";
import { usd } from "@/lib/shared/calc";
import { activeGroups, filterLots, sortLots } from "@/lib/shared/search";
import { lotFacets } from "@/lib/shared/facets";
import { lotKey } from "@/lib/shared/matches";
import { lotsWord } from "@/lib/shared/lotText";
import { userMessage, responseMessage } from "@/lib/shared/errors";
import type { ActiveLot, LotSort, SearchFilters, SearchResponse } from "@/types/auction";
import { DEFAULT_SEARCH_FILTERS, SEARCH_UNIT_KEY, SEARCH_VIEW_KEY, SORT_LABEL } from "@/config/search";
import { FilterPanel } from "@/components/search/FilterPanel";
import { QuickChips } from "@/components/search/QuickChips";
import { ActiveChips } from "@/components/search/ActiveChips";
import { ClientChip } from "@/components/search/ClientChip";
import { LotRows } from "@/components/search/LotRows";
import { LotCards } from "@/components/search/LotCards";
import type { MileUnit } from "@/components/search/summary";
import { setLocalPref, useLocalPref } from "@/lib/client/localPref";
import { t, localeOf } from "@/lib/shared/i18n";

function filtersFromUrl(): SearchFilters {
  if (typeof window === "undefined") return DEFAULT_SEARCH_FILTERS;
  const p = new URLSearchParams(window.location.search);
  const n = (k: string) => {
    const v = Number(p.get(k));
    return Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
  };
  return {
    ...DEFAULT_SEARCH_FILTERS,
    make: (p.get("make") ?? DEFAULT_SEARCH_FILTERS.make).slice(0, 40),
    model: (p.get("model") ?? DEFAULT_SEARCH_FILTERS.model).slice(0, 60),
    yearFrom: n("yearFrom") || DEFAULT_SEARCH_FILTERS.yearFrom,
    yearTo: n("yearTo") || DEFAULT_SEARCH_FILTERS.yearTo,
    maxMiles: n("maxMiles") || DEFAULT_SEARCH_FILTERS.maxMiles,
  };
}

export default function SearchPage() {
  const [filters, setFilters] = useState<SearchFilters>(filtersFromUrl);
  const [clientId] = useState(() => (typeof window === "undefined" ? "" : (new URLSearchParams(window.location.search).get("client") ?? "").slice(0, 40)));
  const [busy, setBusy] = useState(false);
  const [busyPage, setBusyPage] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [loaded, setLoaded] = useState<ActiveLot[]>([]);
  const [searchedAt, setSearchedAt] = useState(0);
  const [panel, setPanel] = useState(false);
  const view = useLocalPref(SEARCH_VIEW_KEY, "rows") === "cards" ? "cards" : "rows";
  const unit: MileUnit = useLocalPref(SEARCH_UNIT_KEY, "mi") === "km" ? "km" : "mi";
  const last = useRef<{ filters: SearchFilters; loose: boolean }>({ filters: DEFAULT_SEARCH_FILTERS, loose: false });

  const set = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => setFilters((prev) => ({ ...prev, [key]: value }));
  const makes = useMakes();
  const models = useModels(filters.make, makes, filters.yearFrom, filters.yearTo);

  async function search(e?: React.FormEvent, next = filters) {
    e?.preventDefault();
    if (!next.make.trim() || busy) return;
    const make = canonicalMake(next.make);
    const fixed = { ...next, make, model: canonicalModel(make, next.model) };
    if (fixed.make !== next.make || fixed.model !== next.model) setFilters((prev) => ({ ...prev, make: fixed.make, model: fixed.model }));
    last.current = { filters: fixed, loose: false };
    await load(1);
  }

  async function load(page: number) {
    if (busy) return;
    setBusy(true);
    setBusyPage(page);
    setError("");
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ filters: last.current.filters, page, loose: last.current.loose }),
      });
      const data = (await res.json().catch(() => null)) as (SearchResponse & { error?: string }) | null;
      if (!res.ok || !data || data.error) throw new Error(responseMessage("/api/search", res.status, data, t("Не вдалося виконати пошук.")));
      if (page === 1) last.current.loose = Boolean(data.loose);
      setResult((prev) => ({ ...data, comparables: page === 1 ? data.comparables : (prev?.comparables ?? null) }));
      setLoaded((prev) => {
        if (page === 1) return data.lots;
        const seen = new Set(prev.map(lotKey));
        return [...prev, ...data.lots.filter((l) => !seen.has(lotKey(l)))];
      });
      setSearchedAt(Date.now());
    } catch (err) {
      setError(userMessage(err, t("Не вдалося виконати пошук.")));
    } finally {
      setBusy(false);
    }
  }

  const facets = useMemo(() => lotFacets(loaded, filters, searchedAt), [loaded, filters, searchedAt]);
  const lots = useMemo(() => sortLots(filterLots(loaded, filters, false, searchedAt), filters.sort), [loaded, filters, searchedAt]);
  const active = activeGroups(filters).length;
  const searching = busy && busyPage === 1;

  const changeMake = (make: string) => {
    const next = { ...filters, make, model: "", models: [], series: [] };
    setFilters(next);
    void search(undefined, next);
  };
  const reset = () => {
    if (busy) return;

    const next = {
      ...DEFAULT_SEARCH_FILTERS,
      make: filters.make,
      model: filters.model,
      yearFrom: filters.yearFrom,
      yearTo: filters.yearTo,
      auction: filters.auction,
      maxBidUsd: filters.maxBidUsd,
      sort: filters.sort,
    };

    setFilters(next);
    void search(undefined, next);
  };

  const page = result?.page ?? 1;
  const pages = result?.totalPages ?? 1;

  const handleLoadMore = () => {
    const currentFilters = { ...filters, sort: "date" };
    const previousFilters = { ...last.current.filters, sort: "date" };

    if (JSON.stringify(currentFilters) !== JSON.stringify(previousFilters)) {
      void search(undefined, filters);
    } else {
      void load(page + 1);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={
          <>
            <span className="size-1.5 rounded-full bg-accent" /> {t("Copart, IAAI, Copart Canada, Finland, Emirates · активні торги")}
          </>
        }
        title={t("Пошук лотів")}
        action={clientId ? <ClientChip id={clientId} /> : undefined}
      />

      <form onSubmit={search} noValidate className="card rise p-4 sm:p-5">
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-[1.3fr_1.3fr_0.8fr_0.8fr_1.3fr_1fr_auto]">
          <Field label={t("Марка")} required>
            <Combobox options={makes} minChars={0} placeholder="BMW" value={filters.make} onChange={(v) => set("make", v)} />
          </Field>
          <Field label={t("Модель")}>
            <Combobox options={models} minChars={0} placeholder={models[0] ?? "3 Series"} value={filters.model} onChange={(v) => set("model", v)} />
          </Field>
          <Field label={t("Рік від")}>
            <NumberInput value={filters.yearFrom} onChange={(v) => set("yearFrom", Math.round(v))} placeholder="2018" />
          </Field>
          <Field label={t("Рік до")}>
            <NumberInput value={filters.yearTo} onChange={(v) => set("yearTo", Math.round(v))} placeholder="2020" />
          </Field>
          <Field label={t("Аукціон")}>
            <Select<SearchFilters["auction"]>
              value={filters.auction}
              onChange={(v) => set("auction", v)}
              options={[{ value: "all", label: t("Усі аукціони") }, ...SEARCHABLE.map((a) => ({ value: a, label: AUCTIONS[a].label }))]}
            />
          </Field>
          <Field label={t("Ставка до")}>
            <NumberInput value={filters.maxBidUsd} onChange={(v) => set("maxBidUsd", v)} suffix="$" placeholder="12000" />
          </Field>
          <Button type="submit" className="col-span-2 w-full sm:col-span-3 lg:col-span-1 lg:w-auto" disabled={busy || !filters.make.trim()}>
            {busy ? <span aria-hidden className="loading loading-ring loading-sm" /> : <Search className="size-4.5" />}
            {busy ? t("Шукаю…") : t("Шукати лоти")}
          </Button>
        </div>
      </form>

      {error && (
        <div className="mt-5">
          <Notice tone="bad" title={t("Пошук не виконано")}>
            {error}
          </Notice>
        </div>
      )}

      {searching ? (
        <PageLoader label={t("Шукаю лоти…")} />
      ) : (
        <>
        {result && !result.configured && (
          <div className="mt-5 space-y-3">
            <Notice tone="warn" title={t("Список лотів зараз недоступний")}>
              {t("Відкрийте пошук на сайтах аукціонів за посиланнями нижче.")}
            </Notice>
            <div className="flex flex-wrap gap-2">
              {result.links.map((l) => (
                <OutLink key={l.href} link={l} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line2 bg-surface px-4 text-sm font-medium hover:bg-panel2" />
              ))}
            </div>
          </div>
        )}

        {result?.configured && result.message && loaded.length === 0 && (
          <div className="mt-5">
            <Notice tone="warn" title={t("Нічого не знайдено")}>
              {t(result.message)}
            </Notice>
          </div>
        )}

            {result?.configured && (loaded.length > 0 || page < pages) && (
          <>
            <div className="mt-4">
              <QuickChips facets={facets} filters={filters} set={set} />
            </div>

            <button
              type="button"
              onClick={() => setPanel((v) => !v)}
              aria-expanded={panel}
              aria-controls="search-filters"
              className="btn mt-4 w-full justify-between border-base-300 bg-base-100 xl:hidden"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="size-4" aria-hidden /> {t("Фільтри")}
                {active > 0 && <span className="badge badge-primary badge-sm">{active}</span>}
              </span>
              <span className="text-xs font-medium text-muted">{panel ? t("Сховати") : t("Показати")}</span>
            </button>

            <div className="mt-4 flex flex-col gap-5 xl:flex-row xl:items-start">
              <div id="search-filters" className={`${panel ? "block" : "hidden"} w-full xl:block xl:w-[290px] xl:flex-none`}>
                <FilterPanel
                  lots={loaded}
                  facets={facets}
                  filters={filters}
                  set={set}
                  unit={unit}
                  onUnit={(u) => setLocalPref(SEARCH_UNIT_KEY, u)}
                  onMake={changeMake}
                  onReset={reset}
                />
                <Button
                  type="button"
                  className="mt-3 w-full xl:hidden"
                  onClick={() => {
                    setPanel(false);
                    requestAnimationFrame(() => document.getElementById("search-results")?.scrollIntoView({ behavior: "smooth", block: "start" }));
                  }}
                >
                  {t("Показати результати: {v0}", { v0: lots.length })}
                </Button>
              </div>

              <section id="search-results" className="card min-w-0 flex-1 scroll-mt-20 overflow-hidden" aria-label={t("Результати")}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-2.5 pt-3.5">
                  <h2 className="font-display text-lg font-bold" aria-live="polite">
                    {lots.length.toLocaleString(localeOf())} {lotsWord(lots.length)}
                  </h2>
                  <span className="text-[13px] text-muted">
                    {t("з {v0} завантажених", { v0: loaded.length.toLocaleString(localeOf()) })}
                  </span>
                  <span className="hidden flex-1 sm:block" />
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
                      <Select<LotSort>
                        value={filters.sort}
                        onChange={(v) => set("sort", v)}
                        size="sm"
                        label={t("Сортувати")}
                        options={(Object.keys(SORT_LABEL) as LotSort[]).map((v) => ({ value: v, label: SORT_LABEL[v] }))}
                      />
                    </div>
                    <div role="radiogroup" aria-label={t("Вигляд списку")} className="join">
                      {(["rows", "cards"] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          role="radio"
                          aria-checked={view === v}
                          onClick={() => setLocalPref(SEARCH_VIEW_KEY, v)}
                          className={`btn join-item btn-sm ${view === v ? "border-base-content bg-base-content text-base-100 hover:bg-base-content/85" : "border-base-300 bg-base-100 font-medium"}`}
                        >
                          {v === "rows" ? t("Рядки") : t("Картки")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-3">
                  <ActiveChips filters={filters} unit={unit} onChange={setFilters} />
                </div>

                {result.comparables && (
                  <p className="border-t border-line bg-panel2/50 px-4 py-2 text-xs text-muted">
                    {t("Медіана продажів схожих")}: <b className="text-ink">{usd(result.comparables.medianUsd)}</b> · {t("середина")} {usd(result.comparables.p25Usd)}–{usd(result.comparables.p75Usd)} {t("· продажів:")} {result.comparables.count}
                  </p>
                )}

                {lots.length === 0 ? (
                  <div className="border-t border-line px-4 py-8 text-center">
                    <p className="text-sm text-muted">{t("Жоден завантажений лот не пройшов ці фільтри.")}</p>
                    <button type="button" onClick={reset} className="btn btn-sm mt-3 border-base-300 bg-base-100">
                      {t("Скинути фільтри")}
                    </button>
                  </div>
                ) : view === "cards" ? (
                  <LotCards lots={lots} unit={unit} clientId={clientId} />
                ) : (
                  <LotRows lots={lots} unit={unit} clientId={clientId} />
                )}

                {pages > 1 && (
                  <nav
                    aria-label={t("Сторінки")}
                    className="flex flex-col items-center gap-3 border-t border-line px-4 py-4 sm:flex-row sm:justify-center"
                  >
                    {page < pages && (
                      <button
                        type="button"
                        className="btn btn-outline w-full sm:w-auto"
                        disabled={busy}
                            onClick={handleLoadMore}
                      >
                        {busy && <span aria-hidden className="loading loading-ring loading-sm" />}
                        {busy ? t("Завантажую…") : t("Показати ще")}
                      </button>
                    )}
                    <span className="text-[13px] text-muted tabular-nums">
                      {t("Сторінка {v0} з {v1}", { v0: page, v1: pages })}
                    </span>
                  </nav>
                )}
              </section>
            </div>
          </>
        )}
        </>
      )}
      {!result && !error && !searching && (
        <p className="mt-6 text-sm text-muted">
          {t("Почніть з марки. Решта фільтрів за бажанням: що менше обмежень, то більше лотів.")}
        </p>
      )}
    </div>
  );
}
