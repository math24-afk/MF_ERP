"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";
import { Badge, Button, Card, Input, Select } from "@/components/ui";
import { Nav } from "@/components/nav";
import type { Event, EventLine, Inventory, Item, Recipe, RecipeComponent } from "@/lib/domain";
import { formatQty, toBaseQty } from "@/lib/domain";

type Data = {
  items: Item[];
  recipes: Recipe[];
  components: RecipeComponent[];
  inventory: Inventory[];
  events: Event[];
  lines: EventLine[];
};

function byId<T extends { id: string }>(arr: T[]) {
  const m = new Map<string, T>();
  for (const a of arr) m.set(a.id, a);
  return m;
}

export default function SimulationPage() {
  const supabase = useMemo(() => createClient(), []);
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState<string>("");

  const [newTitle, setNewTitle] = useState("Évènement (demo)");
  const [newDays, setNewDays] = useState("10");

  async function load() {
    setLoading(true);
    const [
      { data: items, error: e1 },
      { data: recipes, error: e2 },
      { data: components, error: e3 },
      { data: inventory, error: e4 },
      { data: events, error: e5 },
      { data: lines, error: e6 },
    ] = await Promise.all([
      supabase.from("items").select("*").order("name"),
      supabase.from("recipes").select("*").order("name"),
      supabase.from("recipe_components").select("*"),
      supabase.from("inventory").select("*"),
      supabase.from("events").select("*").order("event_date"),
      supabase.from("event_lines").select("*"),
    ]);

    const err = e1 || e2 || e3 || e4 || e5 || e6;
    if (err) {
      alert(err.message);
      setLoading(false);
      return;
    }

    const d: Data = {
      items: (items ?? []) as any,
      recipes: (recipes ?? []) as any,
      components: (components ?? []) as any,
      inventory: (inventory ?? []) as any,
      events: (events ?? []) as any,
      lines: (lines ?? []) as any,
    };
    setData(d);
    if (!selectedEventId && d.events.length) setSelectedEventId(d.events[0].id);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const computed = useMemo(() => {
    if (!data || !selectedEventId) return null;

    const items = byId(data.items);

    const recipesByOutput = new Map<string, Recipe>();
    for (const r of data.recipes) recipesByOutput.set(r.output_item_id, r);

    const compsByRecipe = new Map<string, RecipeComponent[]>();
    for (const c of data.components) {
      const arr = compsByRecipe.get(c.recipe_id) ?? [];
      arr.push(c);
      compsByRecipe.set(c.recipe_id, arr);
    }

    const inv = new Map<string, number>();
    for (const i of data.inventory) inv.set(i.item_id, Number(i.qty_base));

    const lines = data.lines.filter((l) => l.event_id === selectedEventId);

    // Demand PF
    const demandPF = new Map<string, number>();
    for (const l of lines) demandPF.set(l.output_item_id, (demandPF.get(l.output_item_id) ?? 0) + Number(l.qty));

    // Production need (demand - PF stock)
    const productionNeedPF = new Map<string, number>();
    for (const [pfId, qty] of demandPF.entries()) {
      const pfStock = inv.get(pfId) ?? 0; // PF base = u
      productionNeedPF.set(pfId, Math.max(qty - pfStock, 0));
    }

    // MP requirements (BOM 1 level)
    type Req = { itemId: string; requiredBase: number; availableBase: number; shortageBase: number };
    const reqByMP = new Map<string, Req>();

    for (const [pfId, needUnits] of productionNeedPF.entries()) {
      if (needUnits <= 0) continue;
      const recipe = recipesByOutput.get(pfId);
      if (!recipe) continue;

      const scale = needUnits / Number(recipe.yield_qty || 1);
      const comps = compsByRecipe.get(recipe.id) ?? [];

      for (const c of comps) {
        const mp = items.get(c.item_id);
        if (!mp) continue;

        const requiredComponent = Number(c.qty) * scale;
        const requiredBase = toBaseQty(requiredComponent, c.uom);

        const existing = reqByMP.get(mp.id);
        if (!existing) {
          const avail = inv.get(mp.id) ?? 0;
          reqByMP.set(mp.id, {
            itemId: mp.id,
            requiredBase,
            availableBase: avail,
            shortageBase: Math.max(requiredBase - avail, 0),
          });
        } else {
          existing.requiredBase += requiredBase;
          existing.shortageBase = Math.max(existing.requiredBase - existing.availableBase, 0);
        }
      }
    }

    // Max makeable for each PF (limiting ingredient + PF stock)
    const maxMakeable = new Map<string, number>();
    for (const [pfId] of demandPF.entries()) {
      const recipe = recipesByOutput.get(pfId);
      if (!recipe) {
        maxMakeable.set(pfId, 0);
        continue;
      }
      const comps = compsByRecipe.get(recipe.id) ?? [];
      let maxUnits = Infinity;

      for (const c of comps) {
        const mp = items.get(c.item_id);
        if (!mp) continue;
        const avail = inv.get(mp.id) ?? 0;
        const basePerBatch = toBaseQty(Number(c.qty), c.uom);
        if (basePerBatch <= 0) continue;
        const basePerUnit = basePerBatch / Number(recipe.yield_qty || 1);
        maxUnits = Math.min(maxUnits, avail / basePerUnit);
      }

      if (maxUnits === Infinity) maxUnits = 0;
      const pfStock = inv.get(pfId) ?? 0;
      maxMakeable.set(pfId, Math.floor(maxUnits + pfStock));
    }

    return { items, inv, demandPF, productionNeedPF, reqByMP, maxMakeable, lines };
  }, [data, selectedEventId]);

  async function createEvent() {
    const days = Math.max(0, parseInt(newDays || "0", 10));
    const date = new Date();
    date.setDate(date.getDate() + days);

    const title = newTitle.trim() || "Évènement";
    const { data: ev, error } = await supabase.from("events").insert({ title, event_date: date.toISOString() }).select("*").single();
    if (error) return alert(error.message);
    setSelectedEventId(ev.id);
    await load();
  }

  async function addLine(pfId: string, qty: number) {
    if (!selectedEventId) return;
    const { error } = await supabase.from("event_lines").insert({ event_id: selectedEventId, output_item_id: pfId, qty });
    if (error) return alert(error.message);
    await load();
  }

  const pfItems = data?.items.filter((i) => i.item_type === "PF") ?? [];

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Production V0 – Simulation évènement</h1>
          <p className="mt-1 text-sm text-white/70">Recettes + inventaire → production possible + achats nécessaires.</p>
        </div>
        <Nav />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <h2 className="text-lg font-semibold">Évènements</h2>

          <div className="mt-3 space-y-2">
            <label className="text-sm font-medium">Sélection</label>
            <Select value={selectedEventId} onChange={(e) => setSelectedEventId(e.target.value)}>
              {(data?.events ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {new Date(e.event_date).toLocaleDateString("fr-FR")} — {e.title}
                </option>
              ))}
            </Select>
          </div>

          <div className="mt-5 rounded-xl2 bg-white/5 p-3 ring-1 ring-white/10">
            <div className="text-sm font-semibold">Créer un évènement</div>
            <div className="mt-2 grid grid-cols-1 gap-2">
              <Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Titre" />
              <Input value={newDays} onChange={(e) => setNewDays(e.target.value)} placeholder="Dans X jours" type="number" min={0} />
              <Button onClick={createEvent}>Créer</Button>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">Ajouter une demande (PF)</div>
              <Badge>V0</Badge>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2">
              <Select id="pfSelect">
                {pfItems.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </Select>
              <Input id="pfQty" type="number" min={1} defaultValue={10} />
              <Button
                onClick={() => {
                  const sel = document.getElementById("pfSelect") as HTMLSelectElement;
                  const qty = document.getElementById("pfQty") as HTMLInputElement;
                  addLine(sel.value, parseInt(qty.value || "1", 10));
                }}
              >
                Ajouter
              </Button>
            </div>
          </div>
        </Card>

        <Card className="md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Résultat</h2>
            <Button variant="ghost" onClick={load} disabled={loading}>
              Rafraîchir
            </Button>
          </div>

          {loading && <p className="mt-3 text-sm text-white/70">Chargement…</p>}

          {!loading && !computed && <p className="mt-3 text-sm text-white/70">Sélectionne un évènement.</p>}

          {!loading && computed && (
            <div className="mt-4 space-y-6">
              <section>
                <h3 className="text-sm font-semibold text-white/90">Demande & production</h3>
                <div className="mt-2 overflow-hidden rounded-xl2 ring-1 ring-white/10">
                  <table className="w-full text-sm">
                    <thead className="bg-white/5 text-white/80">
                      <tr>
                        <th className="px-3 py-2 text-left">Produit fini</th>
                        <th className="px-3 py-2 text-right">Demandé</th>
                        <th className="px-3 py-2 text-right">Stock PF</th>
                        <th className="px-3 py-2 text-right">À produire</th>
                        <th className="px-3 py-2 text-right">Max faisable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from(computed.demandPF.entries()).map(([pfId, qty]) => {
                        const it = computed.items.get(pfId);
                        const stock = computed.inv.get(pfId) ?? 0;
                        const need = computed.productionNeedPF.get(pfId) ?? 0;
                        const max = computed.maxMakeable.get(pfId) ?? 0;
                        return (
                          <tr key={pfId} className="border-t border-white/10">
                            <td className="px-3 py-2">{it?.name ?? "?"}</td>
                            <td className="px-3 py-2 text-right">{qty}</td>
                            <td className="px-3 py-2 text-right">{stock}</td>
                            <td className="px-3 py-2 text-right">{need}</td>
                            <td className="px-3 py-2 text-right">{max}</td>
                          </tr>
                        );
                      })}
                      {computed.demandPF.size === 0 && (
                        <tr>
                          <td className="px-3 py-3 text-white/70" colSpan={5}>
                            Aucune ligne de demande sur cet évènement.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-white/90">Achats recommandés (MP)</h3>
                <div className="mt-2 overflow-hidden rounded-xl2 ring-1 ring-white/10">
                  <table className="w-full text-sm">
                    <thead className="bg-white/5 text-white/80">
                      <tr>
                        <th className="px-3 py-2 text-left">Matière</th>
                        <th className="px-3 py-2 text-right">Besoin</th>
                        <th className="px-3 py-2 text-right">Stock</th>
                        <th className="px-3 py-2 text-right">À acheter</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from(computed.reqByMP.values())
                        .sort((a, b) => b.shortageBase - a.shortageBase)
                        .map((r) => {
                          const it = computed.items.get(r.itemId);
                          if (!it) return null;
                          return (
                            <tr key={r.itemId} className="border-t border-white/10">
                              <td className="px-3 py-2">{it.name}</td>
                              <td className="px-3 py-2 text-right">{formatQty(r.requiredBase, it.uom_base)}</td>
                              <td className="px-3 py-2 text-right">{formatQty(r.availableBase, it.uom_base)}</td>
                              <td className="px-3 py-2 text-right">{formatQty(r.shortageBase, it.uom_base)}</td>
                            </tr>
                          );
                        })}
                      {computed.reqByMP.size === 0 && (
                        <tr>
                          <td className="px-3 py-3 text-white/70" colSpan={4}>
                            Aucun achat requis (ou recettes manquantes).
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-xs text-white/55">V0 : BOM 1 niveau, conversions simples (kg↔g, L↔ml), pas de densité.</p>
              </section>
            </div>
          )}
        </Card>
      </div>

      <footer className="mt-8 text-xs text-white/55">V0 beta – minimal, sans authentification, sans RLS.</footer>
    </main>
  );
}
