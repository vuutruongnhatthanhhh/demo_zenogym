import { Loader2 } from "lucide-react";

export function ProductListLoadingRow({ colSpan }: { colSpan: number }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-3 py-10">
        <div role="status" className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-4 w-4 text-primary motion-safe:animate-spin" />
          Đang tải sản phẩm...
        </div>
      </td>
    </tr>
  );
}
