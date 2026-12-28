/**
 * Records that are referenced by a bill, a purchase or a ledger entry are
 * archived rather than deleted, so the books keep reconciling. Screens filter
 * by this, and an archived record can always be restored.
 */
export type ArchiveStatus = "active" | "archived" | "all";

export function archiveStatus(value: string | null | undefined): ArchiveStatus {
  return value === "archived" || value === "all" ? value : "active";
}

/** The Mongo clause for a given status. */
export function archiveFilter(status: ArchiveStatus) {
  if (status === "all") return {};
  return { active: status === "active" };
}
