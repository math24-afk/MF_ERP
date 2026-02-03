"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";
import { Button, Card, Input, Select } from "@/components/ui";
import { Nav } from "@/components/nav";

export default function RecipesPage() {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [components, setComponents] = useState<any[]>([]);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>("");

  const [newName, setNewName] = useState("Nouvelle recette");
  const [newOutput, setNewOutput] = useState<string>("");
  const [newYield, setNewYield] = useState("10");

  async function load() {
    const [{ data: items, error: e1 }, { data: recipes, error: e2 }, { data: comps, error: e3 }] = await Promise.all([
      supabase.from("items").select("*").order("name"),
      supabase.from("recipes").select("*").order("name"),
      supabase.from("recipe_components").select("*"),
    ]);
    const err = e1 || e2 || e3;
    if (err) return alert(err.message);

    setItems(items ?? []);
    setRecipes(recipes ?? []);
    setComponents(comps ?? []);
    if (!selectedRecipeId && (recipes ?? []).length) setSelectedRecipeId((recipes ?? [])[0].id);
    if (!newOutput) {
      const firstPF = (items ?? []).find((i: any) => i.item_type === "PF");
      if (firstPF) setNewOutput(firstPF.id);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const mpItems = items.filter((i) => i.item_type === "MP");
  const pfItems = items.filter((i) => i.item_type === "PF");
  const selectedRecipe = recipes.find((r) => r.id === selectedRecipeId);
  const comps = components.filter((c) => c.recipe_id === selectedRecipeId);

  async function createRecipe() {
    if (!newOutput) return alert("Sélectionne un produit fini (output).");
    const { data, error } = await supabase
      .from("recipes")
      .insert({
        code: (newName || "recipe").toLowerCase().replace(/\s+/g, "-"),
        name: newName,
        output_item_id: newOutput,
        yield_qty: parseFloat(newYield || "1"),
        yield_uom: "u",
      })
      .select("*")
      .single();

    if (error) return alert(error.message);
    setSelectedRecipeId(data.id);
    await load();
  }

  async function addComponent() {
    if (!selectedRecipeId) return alert("Sélectionne une recette.");
    const mpId = (document.getElementById("mp") as HTMLSelectElement).value;
    const qty = parseFloat((document.getElementById("qty") as HTMLInputElement).value || "0");
    const uom = (document.getElementById("uom") as HTMLSelectElement).value;

    const { error } = await supabase.from("recipe_components").insert({ recipe_id: selectedRecipeId, item_id: mpId, qty, uom });
    if (error) return alert(error.message);
    await load();
  }

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recettes</h1>
          <p className="mt-1 text-sm text-white/70">BOM simple (1 niveau) + unités g/kg/ml/L/u.</p>
        </div>
        <Nav />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <h2 className="text-lg font-semibold">Créer recette</h2>
          <div className="mt-3 space-y-2">
            <label className="text-sm font-medium">Nom</label>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} />
            <label className="text-sm font-medium">Produit fini (output)</label>
            <Select value={newOutput} onChange={(e) => setNewOutput(e.target.value)}>
              {pfItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </Select>
            <label className="text-sm font-medium">Rendement (unités)</label>
            <Input value={newYield} onChange={(e) => setNewYield(e.target.value)} type="number" min={1} />
            <Button onClick={createRecipe}>Créer</Button>
            <Button variant="ghost" onClick={load}>Rafraîchir</Button>
          </div>
        </Card>

        <Card className="md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Édition BOM</h2>
            <Button variant="ghost" onClick={load}>Rafraîchir</Button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
            <div>
              <label className="text-sm font-medium">Recette</label>
              <Select value={selectedRecipeId} onChange={(e) => setSelectedRecipeId(e.target.value)}>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
              {selectedRecipe && (
                <p className="mt-2 text-xs text-white/60">
                  Rendement: {selectedRecipe.yield_qty} {selectedRecipe.yield_uom}
                </p>
              )}
            </div>

            <div className="rounded-xl2 bg-white/5 p-3 ring-1 ring-white/10">
              <div className="text-sm font-semibold">Ajouter composant</div>
              <div className="mt-2 grid grid-cols-1 gap-2">
                <Select id="mp">
                  {mpItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </Select>
                <div className="grid grid-cols-2 gap-2">
                  <Input id="qty" type="number" min={0} step="0.01" defaultValue={100} />
                  <Select id="uom" defaultValue="g">
                    <option value="g">g</option>
                    <option value="kg">kg</option>
                    <option value="ml">ml</option>
                    <option value="l">L</option>
                    <option value="u">u</option>
                  </Select>
                </div>
                <Button onClick={addComponent}>Ajouter</Button>
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl2 ring-1 ring-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-white/80">
                <tr>
                  <th className="px-3 py-2 text-left">Matière</th>
                  <th className="px-3 py-2 text-right">Qté</th>
                  <th className="px-3 py-2 text-left">UoM</th>
                </tr>
              </thead>
              <tbody>
                {comps.map((c: any) => {
                  const it = items.find((i: any) => i.id === c.item_id);
                  return (
                    <tr key={c.id} className="border-t border-white/10">
                      <td className="px-3 py-2">{it?.name ?? "?"}</td>
                      <td className="px-3 py-2 text-right">{c.qty}</td>
                      <td className="px-3 py-2">{c.uom}</td>
                    </tr>
                  );
                })}
                {comps.length === 0 && (
                  <tr>
                    <td className="px-3 py-3 text-white/70" colSpan={3}>
                      Aucun composant.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </main>
  );
}
