import type { QuoteRequest } from "@/lib/types";

// Editable contract details stored in the quote's quoted_party snapshot.
export interface QuotePartyInfo {
  sellerName: string;
  sellerAddress: string;
  sellerTaxId: string;
  sellerRepresentative: string;
  sellerPosition: string;
  buyerName: string;
  buyerPhone: string;
  buyerAddress: string;
  contractNote?: string;
}

export type SellerPartyInfo = Pick<
  QuotePartyInfo,
  "sellerName" | "sellerAddress" | "sellerTaxId" | "sellerRepresentative" | "sellerPosition"
>;

export const DEFAULT_SELLER_PARTY: SellerPartyInfo = {
  sellerName: "CÔNG TY TNHH ĐẦU TƯ PHÁT TRIỂN DỊCH VỤ CỘNG ĐỒNG VIỆT",
  sellerAddress: "Số 1137 Huỳnh Tấn Phát, Phú Thuận, TP.HCM",
  sellerTaxId: "0314243469",
  sellerRepresentative: "Trần Ngọc Châu",
  sellerPosition: "Giám đốc",
};

export const DEFAULT_CONTRACT_NOTE = [
  "Giá trên CHƯA BAO GỒM chi phí BỐC DỠ, Lắp đặt, Vận chuyển và chưa thuế VAT 8%",
  "Bên A hỗ trợ bốc hàng từ kho lên xe, hàng từ xe xuống tới chỗ lắp máy bên B tự cho người bốc dỡ.",
  "1. Thanh Toán: KHÔNG HOÀN CỌC VỚI BẤT KỲ TRƯỜNG HỢP NÀO",
  "  - Thanh toán 50% giá trị hợp đồng, trước khi hàng lên tàu thanh toán 30%. Phần còn lại 20% thanh toán khi nhận hàng.",
  "2. Thời gian giao hàng:",
  "  Hàng có sẵn: giao luôn trong vòng 1-15 ngày kể từ ngày đặt cọc.",
  "  Hàng order: khoảng 45-60 ngày kể từ ngày ký hợp đồng.",
  "3. Đóng gói: Mỗi máy trong 1 hộp gỗ dán hoặc hộp giấy.",
  "4. Lắp đặt và nghiệm thu: NGAY SAU KHI LẮP XONG",
  "5. Bảo hành tại kho: * Trường hợp máy có lỗi sẽ hướng dẫn từ xa và sẽ gửi linh kiện thay thế cho khách tự thay. Thay xong gửi lại bên bán phần linh kiện bị lỗi.",
  "  - Bảo hành 18 tháng đối với máy điện tử: Lỗi biến tần và màn hình.",
  "  Bảo hành 12 tháng đối với máy cơ nếu có lỗi nhà sản xuất (không bao gồm phần đệm).",
  "",
  "  - Dây cáp: sẽ gửi dây cáp về cho khách tự thay.",
  "",
  "KHÔNG BẢO HÀNH TẠ TAY, TẠ ĐĨA, TẠ LIÊN ĐÒN.",
  "6. Lưu kho: Sản phẩm phải được vận chuyển trong vòng 3 tháng, sau 3 tháng hợp đồng vô hiệu hóa.",
  "7. Đơn đặt hàng này có hiệu lực kể từ ngày ........ cho đến khi có thông báo bảng giá mới.",
].join("\n");

export function getQuotePartyInfo(
  quote: Pick<QuoteRequest, "customerName" | "customerPhone" | "address" | "quotedParty">,
  defaultContractNote?: string
): QuotePartyInfo {
  return {
    ...DEFAULT_SELLER_PARTY,
    buyerName: quote.customerName,
    buyerPhone: quote.customerPhone,
    buyerAddress: quote.address ?? "",
    ...quote.quotedParty,
    contractNote: quote.quotedParty?.contractNote ?? defaultContractNote,
  };
}
