import { createAdminClient } from "@/lib/supabase/admin";
import { getQuoteCodesByAdmin, getQuoteCodeByCode } from "@/lib/data/quote-codes";
import { getContractNoteTemplate } from "@/lib/data/contract-note-template";
import { getQuotePartyInfo, type QuotePartyInfo } from "@/lib/pdf/party-info";
import { defaultWholesaleVnd, type PricingSettings } from "@/lib/pricing";
import type { QuoteLineItem, QuoteRequest, QuoteRequestItem, QuoteStatus } from "@/lib/types";

interface QuoteRow {
  id: string;
  code: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  company_name: string | null;
  address: string | null;
  note: string | null;
  items: QuoteRequestItem[];
  status: QuoteStatus;
  created_at: string;
  quoted_items: QuoteLineItem[] | null;
  quoted_total: number | null;
  quoted_note: string | null;
  quoted_party: QuotePartyInfo | null;
  quoted_at: string | null;
  sent_at: string | null;
  sent_count: number;
  link_code: string | null;
  ip: string | null;
  customer_id: string | null;
  request_count: number;
}

function mapQuote(row: QuoteRow): QuoteRequest {
  return {
    id: row.id,
    code: row.code,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    companyName: row.company_name ?? undefined,
    address: row.address ?? undefined,
    note: row.note ?? undefined,
    items: row.items,
    status: row.status,
    createdAt: row.created_at,
    quotedItems: row.quoted_items ?? undefined,
    quotedTotal: row.quoted_total ?? undefined,
    quotedNote: row.quoted_note ?? undefined,
    quotedParty: row.quoted_party ?? undefined,
    quotedAt: row.quoted_at ?? undefined,
    sentAt: row.sent_at ?? undefined,
    sentCount: row.sent_count ?? 0,
    linkCode: row.link_code ?? undefined,
    customerId: row.customer_id ?? undefined,
    requestCount: row.request_count ?? 1,
  };
}

// Quotes submitted through an admin's personal /bao-gia/{code} link are only
// visible to that admin. Quotes with no link_code (the shared /catalog page,
// no code) are only visible to the super admin (ADMIN_EMAIL) — regular
// admins never see them, matching where the notification email goes.
export async function getAllQuotes(adminId: string, isSuperAdmin: boolean): Promise<QuoteRequest[]> {
  const admin = createAdminClient();
  const myCodes = await getQuoteCodesByAdmin(adminId);
  const codeList = myCodes.map((c) => c.code);

  if (codeList.length === 0 && !isSuperAdmin) return [];

  let query = admin.from("quotes").select("*").order("created_at", { ascending: false });
  if (isSuperAdmin && codeList.length > 0) {
    query = query.or(`link_code.is.null,link_code.in.(${codeList.join(",")})`);
  } else if (isSuperAdmin) {
    query = query.is("link_code", null);
  } else {
    query = query.in("link_code", codeList);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(mapQuote);
}

async function fetchQuoteRaw(id: string): Promise<QuoteRequest | undefined> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("quotes").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? mapQuote(data) : undefined;
}

// Same access rule as getAllQuotes, but for a single quote (e.g. someone
// guessing/typing another admin's quote URL directly).
export async function getQuoteById(
  id: string,
  adminId: string,
  isSuperAdmin: boolean
): Promise<QuoteRequest | undefined> {
  const quote = await fetchQuoteRaw(id);
  if (!quote) return undefined;
  if (quote.linkCode) {
    const owner = await getQuoteCodeByCode(quote.linkCode);
    if (!owner || owner.createdBy !== adminId) return undefined;
  } else if (!isSuperAdmin) {
    return undefined;
  }
  return quote;
}

export interface CreateQuoteInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  companyName?: string;
  address: string;
  note?: string;
  items: QuoteRequestItem[];
  linkCode?: string;
  ip?: string;
  customerId?: string;
}

const RATE_LIMIT_WINDOW_MINUTES = 10;
const RATE_LIMIT_MAX_SUBMISSIONS = 3;

// Captcha only stops bots — a human can still click "submit" repeatedly, so
// this caps how many quote requests the same email, phone, or IP can create
// within a short window regardless of how they were submitted.
export async function isQuoteSubmissionRateLimited(params: {
  email?: string;
  phone?: string;
  ip?: string;
}): Promise<boolean> {
  const admin = createAdminClient();
  const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MINUTES * 60_000).toISOString();

  const checks = [];
  if (params.phone?.trim()) {
    checks.push(
      admin
        .from("quotes")
        .select("id", { count: "exact", head: true })
        .eq("customer_phone", params.phone.trim())
        .gte("created_at", since)
    );
  }
  if (params.email?.trim()) {
    checks.push(
      admin
        .from("quotes")
        .select("id", { count: "exact", head: true })
        .ilike("customer_email", params.email.trim())
        .gte("created_at", since)
    );
  }
  if (params.ip) {
    checks.push(
      admin
        .from("quotes")
        .select("id", { count: "exact", head: true })
        .eq("ip", params.ip)
        .gte("created_at", since)
    );
  }

  const results = await Promise.all(checks);
  for (const { count, error } of results) {
    if (error) throw error;
    if ((count ?? 0) >= RATE_LIMIT_MAX_SUBMISSIONS) return true;
  }
  return false;
}

async function nextQuoteCode(admin: ReturnType<typeof createAdminClient>): Promise<string> {
  const year = new Date().getFullYear();
  // Atomic DB counter (see migrations/0015_quote_code_seq.sql) — counting
  // existing rows + 1 broke as soon as a quote could be deleted (the count
  // drops below the highest sequence already used, so the next submission
  // recomputes a code that's still in use).
  const { data, error } = await admin.rpc("next_quote_seq", { p_year: year });
  if (error) throw error;
  const seq = data as number;
  return `ZG-${year}-${String(seq).padStart(4, "0")}`;
}

export async function createQuoteRequest(input: CreateQuoteInput): Promise<QuoteRequest> {
  const admin = createAdminClient();
  const code = await nextQuoteCode(admin);

  const { data, error } = await admin
    .from("quotes")
    .insert({
      code,
      customer_name: input.customerName,
      customer_email: input.customerEmail,
      customer_phone: input.customerPhone,
      company_name: input.companyName ?? null,
      address: input.address,
      note: input.note ?? null,
      items: input.items,
      status: "new",
      link_code: input.linkCode ?? null,
      ip: input.ip ?? null,
      customer_id: input.customerId ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapQuote(data);
}

export async function getCustomerQuotes(customerId: string): Promise<QuoteRequest[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("quotes")
    .select("*")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapQuote);
}

// Persists a one-time backfill (e.g. category/factory snapshots missing on
// quotes created before those fields existed) so later reads — including
// from routes that don't go through the page-level backfill, like the
// factory PDF download — see the corrected data instead of the original gap.
export async function updateQuoteItems(id: string, items: QuoteRequestItem[]): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from("quotes").update({ items }).eq("id", id);
  if (error) throw error;
}

export async function getCustomerQuoteById(
  id: string,
  customerId: string
): Promise<QuoteRequest | undefined> {
  const quote = await fetchQuoteRaw(id);
  if (!quote || quote.customerId !== customerId) return undefined;
  return quote;
}

// Lets a customer edit the item selection on their own request and resend
// it — bumps request_count (the "Lần N" in the admin notification email)
// and clears any in-progress admin pricing draft, since the item list it
// was based on no longer applies.
export async function resubmitQuoteRequest(
  id: string,
  customerId: string,
  items: QuoteRequestItem[],
  note?: string
): Promise<QuoteRequest | undefined> {
  const existing = await getCustomerQuoteById(id, customerId);
  if (!existing) return undefined;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("quotes")
    .update({
      items,
      note: note ?? null,
      status: "new",
      request_count: existing.requestCount + 1,
      quoted_items: null,
      quoted_total: null,
      quoted_note: null,
      quoted_at: null,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data ? mapQuote(data) : undefined;
}

export async function saveQuotePricing(
  id: string,
  quotedItems: QuoteLineItem[],
  quotedNote?: string,
  quotedParty?: QuotePartyInfo,
  customerEmail?: string
): Promise<QuoteRequest | undefined> {
  const admin = createAdminClient();
  const existing = await fetchQuoteRaw(id);
  if (!existing) return undefined;

  const quotedTotal = quotedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const party = quotedParty ?? (
    existing.status !== "sent" && existing.quotedParty?.contractNote === undefined
      ? getQuotePartyInfo(existing, await getContractNoteTemplate())
      : undefined
  );

  const { data, error } = await admin
    .from("quotes")
    .update({
      quoted_items: quotedItems,
      quoted_total: quotedTotal,
      quoted_note: quotedNote ?? null,
      status: existing.status === "sent" ? "sent" : "quoted",
      quoted_at: new Date().toISOString(),
      ...(party !== undefined ? { quoted_party: party } : {}),
      ...(customerEmail ? { customer_email: customerEmail } : {}),
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data ? mapQuote(data) : undefined;
}

// Saved quotes (drafts and ones already sent) store a snapshot unit price per
// line. When the admin changes the pricing settings, recompute every line
// from its factory price so old quotes follow the new prices too. Lines with
// no known factory price (very old data) are left untouched.
export async function repriceSavedQuotes(settings: PricingSettings): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("quotes")
    .select("id, items, quoted_items, quoted_total")
    .not("quoted_items", "is", null);
  if (error) throw error;

  const rows = (data ?? []) as Pick<QuoteRow, "id" | "items" | "quoted_items" | "quoted_total">[];
  const updates: { id: string; quotedItems: QuoteLineItem[]; quotedTotal: number }[] = [];

  for (const row of rows) {
    const lines = row.quoted_items ?? [];
    if (lines.length === 0) continue;
    const factoryPriceById = new Map((row.items ?? []).map((item) => [item.productId, item.price]));

    let changed = false;
    const quotedItems = lines.map((line) => {
      const factoryPriceUsd = line.factoryPriceUsd ?? factoryPriceById.get(line.productId);
      if (factoryPriceUsd === undefined) return line;
      const unitPrice = defaultWholesaleVnd(factoryPriceUsd, settings);
      if (unitPrice === line.unitPrice && line.factoryPriceUsd !== undefined) return line;
      changed = true;
      return { ...line, unitPrice, factoryPriceUsd };
    });
    const quotedTotal = quotedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    if (changed || quotedTotal !== row.quoted_total) updates.push({ id: row.id, quotedItems, quotedTotal });
  }

  const BATCH = 10;
  for (let i = 0; i < updates.length; i += BATCH) {
    const results = await Promise.all(
      updates.slice(i, i + BATCH).map((u) =>
        admin.from("quotes").update({ quoted_items: u.quotedItems, quoted_total: u.quotedTotal }).eq("id", u.id)
      )
    );
    for (const { error: updateError } of results) if (updateError) throw updateError;
  }
  return updates.length;
}

export async function markQuoteSent(id: string): Promise<QuoteRequest | undefined> {
  const admin = createAdminClient();
  const existing = await fetchQuoteRaw(id);
  if (!existing) return undefined;

  const { data, error } = await admin
    .from("quotes")
    .update({
      status: "sent",
      sent_at: new Date().toISOString(),
      sent_count: existing.sentCount + 1,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data ? mapQuote(data) : undefined;
}

export async function deleteQuote(id: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from("quotes").delete().eq("id", id);
  if (error) throw error;
}
