import { describe, expect, it } from "vitest";
import { createAccount, createSpace, deleteEmptySpace } from "@/lib/actions";
import { LedgerStore, memoryPersistence } from "@/lib/store";

async function setup() {
  const store = new LedgerStore(memoryPersistence());
  await store.load();
  const mainId = await createSpace(store, "Main", "personal");
  await new Promise((resolve) => setTimeout(resolve, 5));
  const investmentId = await createSpace(store, "Investment", "personal");
  return { store, mainId, investmentId };
}

describe("safe Personal space deletion", () => {
  it("deletes an archived empty secondary Personal space and its categories", async () => {
    const { store, mainId, investmentId } = await setup();
    const categoriesBefore = store.getSnapshot().categories.filter(
      (item) => item.space_id === investmentId,
    );
    expect(categoriesBefore.length).toBeGreaterThan(0);
    const investment = store.getSnapshot().spaces.find((item) => item.id === investmentId);
    if (!investment) throw new Error("Investment space was not created.");
    await store.save(
      "space",
      investmentId,
      { ...investment.data, archived: true },
      investmentId,
    );

    await deleteEmptySpace(store, investmentId);

    expect(store.get(investmentId)?.deleted).toBe(true);
    expect(
      store.getSnapshot().categories.some((item) => item.space_id === investmentId),
    ).toBe(false);
    expect(store.get(mainId)?.deleted).toBe(false);
  });

  it("protects the first-created Main Space even if it is archived", async () => {
    const { store, mainId } = await setup();
    const main = store.getSnapshot().spaces.find((item) => item.id === mainId);
    if (!main) throw new Error("Main Space was not created.");
    await store.save("space", mainId, { ...main.data, archived: true }, mainId);

    await expect(deleteEmptySpace(store, mainId)).rejects.toThrow(
      "The Main Space cannot be deleted",
    );
    expect(store.get(mainId)?.deleted).toBe(false);
  });

  it("requires a secondary Personal space to be archived before deletion", async () => {
    const { store, investmentId } = await setup();

    await expect(deleteEmptySpace(store, investmentId)).rejects.toThrow(
      "Archive this Personal space",
    );
    expect(store.get(investmentId)?.deleted).toBe(false);
  });

  it("keeps an archived Personal space when it contains an account", async () => {
    const { store, investmentId } = await setup();
    await createAccount(store, investmentId, "Investment cash", "cash", 0);
    const investment = store.getSnapshot().spaces.find((item) => item.id === investmentId);
    if (!investment) throw new Error("Investment space was not created.");
    await store.save(
      "space",
      investmentId,
      { ...investment.data, archived: true },
      investmentId,
    );

    await expect(deleteEmptySpace(store, investmentId)).rejects.toThrow(
      "contains financial records",
    );
    expect(store.get(investmentId)?.deleted).toBe(false);
  });

  it("preserves the existing empty Managed space deletion behavior", async () => {
    const { store, mainId } = await setup();
    const managedId = await createSpace(store, "Managed", "managed", mainId);

    await deleteEmptySpace(store, managedId);

    expect(store.get(managedId)?.deleted).toBe(true);
  });
});
