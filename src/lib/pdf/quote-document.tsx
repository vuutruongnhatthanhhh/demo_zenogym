import path from "node:path";
import { Document, Page, View, Text, Image, StyleSheet, Font } from "@react-pdf/renderer";
import type { QuoteLineItem, QuoteRequest } from "@/lib/types";
import type { PdfImageSource } from "./pdf-image";
import { DEFAULT_CONTRACT_NOTE, type QuotePartyInfo } from "./party-info";

export interface QuoteDocumentItem extends Omit<QuoteLineItem, "image"> {
  image: PdfImageSource | string;
}

// Helvetica (react-pdf's built-in font) has no Vietnamese diacritics, so we
// register a Unicode font that does.
Font.register({
  family: "Noto Sans",
  fonts: [
    { src: path.join(process.cwd(), "src/lib/pdf/fonts/NotoSans-Regular.ttf"), fontWeight: 400 },
    { src: path.join(process.cwd(), "src/lib/pdf/fonts/NotoSans-Bold.ttf"), fontWeight: 700 },
  ],
});

function formatVnd(value: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: "Noto Sans", color: "#1e293b" },
  title: { fontSize: 15, fontWeight: 700, textAlign: "center", marginBottom: 14 },
  paragraph: { marginBottom: 3, lineHeight: 1.4 },
  partyLine: { marginBottom: 3, lineHeight: 1.4 },
  partyLineBold: { marginBottom: 3, lineHeight: 1.4, fontWeight: 700 },
  spacer: { height: 10 },
  table: { marginTop: 16, borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 4 },
  tableHeaderRow: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    alignItems: "center",
  },
  thText: { color: "#0f172a", fontSize: 9, fontWeight: 700 },
  colIndex: { width: "6%", textAlign: "center" },
  colModel: { width: "15%" },
  colName: { width: "23%" },
  colImage: { width: "12%" },
  colQty: { width: "10%", textAlign: "center" },
  colUnit: { width: "17%", textAlign: "right" },
  colTotal: { width: "17%", textAlign: "right" },
  productImage: { width: 34, height: 34, borderRadius: 4, objectFit: "cover" },
  totalsBox: { marginTop: 10, alignItems: "flex-end" },
  grandTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: 220,
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#1d4ed8",
  },
  grandTotalLabel: { fontSize: 11, fontWeight: 700 },
  grandTotalValue: { fontSize: 12, fontWeight: 700, color: "#1d4ed8" },
  noteTitle: { marginTop: 16, fontSize: 10, fontWeight: 700, color: "#0f172a" },
  noteBlock: { marginTop: 4, fontSize: 9, color: "#334155", lineHeight: 1.5 },
});

export interface QuoteDocumentProps {
  quote: QuoteRequest;
  items: QuoteDocumentItem[];
  party: QuotePartyInfo;
}

export function QuoteDocument({ quote, items, party }: QuoteDocumentProps) {
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const contractNote = party.contractNote ?? DEFAULT_CONTRACT_NOTE;
  const modelByProductId = new Map(quote.items.map((item) => [item.productId, item.model]));
  // getDate()/getMonth()/getFullYear() read the server's local timezone,
  // which is fine on a Vietnam-based dev machine but shifts by 7 hours on
  // Vercel (UTC) — so pin the timezone explicitly instead.
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).formatToParts(new Date());
  const day = dateParts.find((p) => p.type === "day")?.value ?? "";
  const month = dateParts.find((p) => p.type === "month")?.value ?? "";
  const year = dateParts.find((p) => p.type === "year")?.value ?? "";

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>HỢP ĐỒNG MUA THIẾT BỊ GYM</Text>

        <Text style={styles.paragraph}>Căn cứ nhu cầu và khả năng thực hiện của 2 bên.</Text>
        <Text style={styles.paragraph}>
          Hôm nay, ngày {day} tháng {month} năm {year}. Chúng tôi gửi đến quý khách hàng chi tiết
          báo giá như sau:
        </Text>

        <Text style={styles.partyLineBold}>BÊN BÁN HÀNG (BÊN A): {party.sellerName}.</Text>
        <Text style={styles.partyLine}>Địa chỉ: {party.sellerAddress}.</Text>
        <Text style={styles.partyLine}>MST: {party.sellerTaxId}</Text>
        <Text style={styles.partyLine}>Đại diện: {party.sellerRepresentative}</Text>
        <Text style={styles.partyLine}>Chức vụ: {party.sellerPosition}</Text>

        <View style={styles.spacer} />

        <Text style={styles.partyLineBold}>BÊN MUA HÀNG (BÊN B): {party.buyerName}</Text>
        <Text style={styles.partyLine}>SĐT: {party.buyerPhone}</Text>
        <Text style={styles.partyLine}>Địa chỉ: {party.buyerAddress || "........................................"}</Text>

        <View style={styles.table}>
          <View style={styles.tableHeaderRow}>
            <Text style={[styles.thText, styles.colIndex]}>NO.</Text>
            <Text style={[styles.thText, styles.colModel]}>MODEL</Text>
            <Text style={[styles.thText, styles.colName]}>NAME</Text>
            <Text style={[styles.thText, styles.colImage]}>PHOTO</Text>
            <Text style={[styles.thText, styles.colQty]}>QTY</Text>
            <Text style={[styles.thText, styles.colUnit]}>UNIT PRICE</Text>
            <Text style={[styles.thText, styles.colTotal]}>TOTAL</Text>
          </View>
          {items.map((item, idx) => (
            <View style={styles.tableRow} key={`${item.productId}-${idx}`} wrap={false}>
              <Text style={styles.colIndex}>{idx + 1}</Text>
              <Text style={styles.colModel}>{item.model ?? modelByProductId.get(item.productId) ?? "-"}</Text>
              <Text style={styles.colName}>{item.name}</Text>
              <View style={styles.colImage}>
                <Image style={styles.productImage} src={item.image} />
              </View>
              <Text style={styles.colQty}>{item.quantity}</Text>
              <Text style={styles.colUnit}>{formatVnd(item.unitPrice)}</Text>
              <Text style={styles.colTotal}>{formatVnd(item.unitPrice * item.quantity)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totalsBox}>
          <View style={styles.grandTotalRow}>
            <Text style={styles.grandTotalLabel}>Tổng cộng</Text>
            <Text style={styles.grandTotalValue}>{formatVnd(total)}</Text>
          </View>
        </View>

        {contractNote.trim() ? (
          <>
            <Text style={styles.noteTitle} minPresenceAhead={16}>NOTE:</Text>
            <Text style={styles.noteBlock}>{contractNote}</Text>
          </>
        ) : null}
      </Page>
    </Document>
  );
}
