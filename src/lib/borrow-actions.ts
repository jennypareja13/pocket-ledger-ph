import { mainSpaces } from "./selectors";
import type { CategoryData, SpaceData } from "./types";
import type { Change, LedgerStore, Snapshot } from "./store";
import { validateRecord } from "./validate-record";

const BORROW_CATEGORIES = [
  { name: "Borrow", type: "expense" as const, system: "borrow" as const },
  { name: "Borrow repaid", type: "income" as const, system: "borrow_repaid" as const },
];

function requireMain(snap: Snapshot, mainId: string) {
  const main = mainSpaces(snap.spaces).find((space) => space.id === mainId);
  if (!main) throw new Error("Choose an active Main Space.");
  return main;
}

export function borrowTrackingEnabled(snap: Snapshot, mainId: string): boolean {
  return snap.spaces.find((space) => space.id === mainId)?.data.modules?.borrow === true;
}

export async function toggleBorrowTracking(store: LedgerStore, mainId: string, enabled: boolean) {
  const snap = store.getSnapshot();
  const main = requireMain(snap, mainId);
  if (typeof enabled !== "boolean") throw new Error("Choose whether Borrow tracking is enabled.");
  const changes: Change[] = [];
  if (enabled) {
    for (const spec of BORROW_CATEGORIES) {
      const existingTracked = snap.categories.find(
        (category) => category.space_id === mainId && category.data.system === spec.system,
      );
      if (existingTracked) continue;
      const names = new Set(
        snap.categories
          .filter((category) => category.space_id === mainId && category.data.type === spec.type)
          .map((category) => category.data.name.trim().toLocaleLowerCase()),
      );
      let trackedName = spec.name;
      if (names.has(spec.name.toLocaleLowerCase())) {
        trackedName = `${spec.name} (tracked)`;
        let suffix = 2;
        while (names.has(trackedName.toLocaleLowerCase())) {
          trackedName = `${spec.name} (tracked ${suffix})`;
          suffix++;
        }
      }
      const data: CategoryData = {
        name: trackedName,
        type: spec.type,
        system: spec.system,
      };
      changes.push({ kind: "category", space_id: mainId, data });
    }
  }
  const data: SpaceData = {
    ...main.data,
    modules: { ...main.data.modules, borrow: enabled },
  };
  changes.push({ kind: "space", id: main.id, space_id: main.space_id ?? main.id, data });
  const at = new Date().toISOString();
  const ready = changes.map((change) => ({
    ...change,
    id: change.id ?? crypto.randomUUID(),
    deleted: false,
    created_at: at,
    updated_at: at,
  }));
  for (const record of ready) {
    const result = validateRecord(record, { idPolicy: "uuid" });
    if (!result.ok) throw new Error(result.reason);
  }
  await store.apply(ready);
}
