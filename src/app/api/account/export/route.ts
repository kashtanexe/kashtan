import { getCurrentExec } from "@/server/auth";
import { exportPersonalData } from "@/server/account/personal-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await exportPersonalData(await getCurrentExec());
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="filtr-data.json"', "Cache-Control": "no-store" },
  });
}
