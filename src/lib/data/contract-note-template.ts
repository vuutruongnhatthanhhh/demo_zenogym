import { DEFAULT_CONTRACT_NOTE } from "@/lib/pdf/party-info";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getContractNoteTemplate(): Promise<string> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("pricing_settings")
    .select("contract_note_template")
    .eq("id", 1)
    .single();

  if (error && error.code !== "42703") throw error;
  return data?.contract_note_template ?? DEFAULT_CONTRACT_NOTE;
}

export async function updateContractNoteTemplate(note: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("pricing_settings")
    .update({ contract_note_template: note })
    .eq("id", 1)
    .select("id")
    .single();
  if (error) throw error;
}
