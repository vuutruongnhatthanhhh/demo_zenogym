import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateContractNoteTemplate } from "@/lib/data/contract-note-template";

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (typeof body?.note !== "string") {
    return NextResponse.json({ error: "Ghi chú hợp đồng không hợp lệ" }, { status: 400 });
  }

  try {
    await updateContractNoteTemplate(body.note);
  } catch (error) {
    console.error("Không lưu được mẫu ghi chú hợp đồng:", error);
    return NextResponse.json({ error: "Không lưu được mẫu ghi chú hợp đồng" }, { status: 500 });
  }

  return NextResponse.json({ note: body.note });
}
