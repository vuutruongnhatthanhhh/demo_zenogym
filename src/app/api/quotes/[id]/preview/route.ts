export const dynamic = "force-dynamic";
// No-op on Vercel Hobby (hard-capped at 10s) but takes effect automatically
// on Pro/Enterprise, where PDF generation has more room.
export const maxDuration = 60;

import { createElement } from "react";
import type { ReactElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getCurrentUser } from "@/lib/auth";
import { getContractNoteTemplate } from "@/lib/data/contract-note-template";
import { getQuoteById } from "@/lib/data/quotes";
import { QuoteDocument, type QuoteDocumentItem } from "@/lib/pdf/quote-document";
import { toPdfImageSource } from "@/lib/pdf/pdf-image";
import { getQuotePartyInfo, type QuotePartyInfo } from "@/lib/pdf/party-info";
import type { QuoteLineItem } from "@/lib/types";

// Renders the exact PDF that would be emailed to the customer, using the
// admin's in-progress edits — but never saves anything or sends an email.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  const { id } = await params;
  const quote = await getQuoteById(id, user.id, user.isSuperAdmin);
  if (!quote) {
    return NextResponse.json({ error: "Không tìm thấy yêu cầu" }, { status: 404 });
  }

  const body = await req.json();
  const items = body.items as QuoteLineItem[];
  const note = body.note as string | undefined;
  const partyOverrides = body.party as Partial<QuotePartyInfo> | undefined;

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Danh sách sản phẩm không hợp lệ" }, { status: 400 });
  }
  if (partyOverrides?.contractNote !== undefined && typeof partyOverrides.contractNote !== "string") {
    return NextResponse.json({ error: "Ghi chú hợp đồng không hợp lệ" }, { status: 400 });
  }

  const contractNote = partyOverrides?.contractNote ?? quote.quotedParty?.contractNote ?? await getContractNoteTemplate();
  const party: QuotePartyInfo = { ...getQuotePartyInfo(quote), ...partyOverrides, contractNote };

  const previewQuote = { ...quote, quotedItems: items, quotedNote: note };
  const pdfItems: QuoteDocumentItem[] = await Promise.all(
    items.map(async (item) => ({ ...item, image: (await toPdfImageSource(item.image)) ?? item.image }))
  );
  const pdfBuffer = await renderToBuffer(
    createElement(QuoteDocument, { quote: previewQuote, items: pdfItems, party }) as ReactElement<DocumentProps>
  );

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="bao-gia-${quote.code}-xem-truoc.pdf"`,
    },
  });
}
