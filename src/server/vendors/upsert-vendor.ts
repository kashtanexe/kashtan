import { companyNameOf } from "@/lib/email/address";
import { getRepo } from "@/server/repo";

export async function upsertVendor(input: { email: string; name?: string; companyName?: string }) {
  return getRepo().upsertVendorContact({
    email: input.email,
    name: input.name ?? "",
    companyName: input.companyName || companyNameOf(input.email),
  });
}
