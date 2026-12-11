import { ProviderError, auctionConfigured, callProvider } from "@/lib/server/provider";
import { priceStats, salePricesFrom } from "@/lib/shared/auction";
import { auctionSearchLinks, findMatchingPage, listFrom, normalizeFilters, parseProviderSearchPage, providerParams } from "@/lib/shared/search";
import { SEARCHABLE, regionOf } from "@/lib/shared/auctions";
import { requireUser } from "@/lib/server/auth";
import { fail } from "@/lib/server/http";
import { route } from "@/lib/server/route";
import type { SearchFilters, SearchResponse } from "@/types/auction";
import { langOf, withLang } from "@/lib/shared/i18n";
import { PER_PAGE, MAX_RESULTS, MAX_PAGE_REQUESTS, SEARCH_TIMEOUT_MS } from "@/config/search";

export const maxDuration = 60;


const int = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : 0;

async function handlePOST(request: Request) {
  const user = await requireUser("search");
  if (user instanceof Response) return user;

  let body: { filters?: Partial<SearchFilters>; page?: unknown; loose?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, "Не вдалося прочитати запит.");
  }
  const filters = normalizeFilters(body.filters, SEARCHABLE);
  if (!filters.make) return fail(400, "Вкажіть хоча б марку авто.");

  const base: SearchResponse = {
    configured: auctionConfigured(),
    lots: [],
    total: 0,
    comparables: null,
    links: withLang(langOf(user.market), () => auctionSearchLinks(filters)),
  };
  if (!base.configured) return Response.json(base);

  const page = int(body.page, 1, 200) || 1;
  const params = providerParams(filters, page, PER_PAGE);

  const comparableParams: Record<string, string | number> = { make: filters.make, page: 1, per_page: PER_PAGE };
  if (filters.model) comparableParams.model = filters.model.split(/\s+/)[0];
  if (filters.yearFrom) comparableParams.year_from = filters.yearFrom;
  if (filters.yearTo) comparableParams.year_to = filters.yearTo;
  const region = regionOf(filters.auction === "all" ? "Copart" : filters.auction);
  const comparableAuctions = SEARCHABLE.filter((a) => regionOf(a) === region);

  try {
    let loose = body.loose === true || !filters.model;
    let raw: unknown;
    let requests = 0;
    const deadline = Date.now() + SEARCH_TIMEOUT_MS;
    const remainingTimeout = () =>
      Math.max(1, Math.min(20_000, deadline - Date.now()));
    if (!loose) {
      requests++;
      raw = await callProvider(
        "/api/v2/get-active-lots",
        { ...params, model: filters.model },
        remainingTimeout(),
      );
      if (listFrom(raw).length === 0 && page === 1) loose = true;
    }
    const looseModel = Boolean(filters.model) && loose;
    if (loose) {
      requests++;
      raw = await callProvider(
        "/api/v2/get-active-lots",
        params,
        remainingTimeout(),
      );
    }
    const sold =
      page === 1 && Date.now() < deadline
        ? await callProvider(
          "/api/v2/get-cars",
          comparableParams,
          remainingTimeout(),
        ).catch(() => null)
        : null;

    const matching = await findMatchingPage(
      parseProviderSearchPage(raw),
      page,
      filters,
      looseModel,
      async (nextPage) =>
        parseProviderSearchPage(
          await callProvider(
            "/api/v2/get-active-lots",
            {
              ...params,
              page: nextPage,
              ...(!loose ? { model: filters.model } : {}),
            },
            remainingTimeout(),
          ),
        ),
      MAX_PAGE_REQUESTS - requests + 1,
      deadline,
    );

    const currentPage = matching.page;
    const pagination = matching.pagination;
    const lots = matching.lots;
    const received = matching.received;

    if (received > 0 && lots.length === 0) {
      console.error(
        "Provider: lots received but filtered out or unmapped; keys:",
        matching.sampleKeys,
      );
    }

    const comparables = priceStats(salePricesFrom(sold, comparableAuctions));
    return Response.json({
      ...base,
      lots: lots.slice(0, MAX_RESULTS).map((lot) => ({ ...lot, vin: "" })),
      total: lots.length,
      comparables,
      page: currentPage,
      totalPages: Math.min(pagination.totalPages, 200),
      providerTotal: pagination.total,
      loose,
      message:
        lots.length === 0
          ? received > 0
            ? Math.min(pagination.totalPages, 200) > currentPage
              ? "На цій сторінці жоден лот не пройшов ваші фільтри. Перейдіть на наступну сторінку або послабте фільтри."
              : "Лоти знайдено, але жоден не підійшов за моделлю чи роками. Змініть модель або роки."
            : "Активних лотів за цими фільтрами не знайдено. Спробуйте розширити роки чи прибрати фільтри."
          : undefined,
    } satisfies SearchResponse);
  } catch (error) {
    if (error instanceof ProviderError) return Response.json({ ...base, message: error.message });
    console.error(error);
    return Response.json({ ...base, message: "Не вдалося отримати лоти. Спробуйте ще раз." });
  }
}

export const POST = route(handlePOST);
