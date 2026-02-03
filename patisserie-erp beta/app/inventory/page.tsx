"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";
import { Button, Card, Input } from "@/components/ui";
import { Nav } from "@/components/nav";
import { formatQty } from "@/lib/domain";

export default function InventoryPage() {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<any[]>([]);
  const [inv, setInv] = useState<any[]>([]);

  async function load() {
    const [{ data: items, error: e1 }, { data: inv, error: e2 }] = await Promise.all([
      supabase.from("items").select("*").order("item_type").order("name"),
      supabase.from("inventory").select("*"),
    ]);
    const err = e1 || e2;
    if (err) return alert(err.message);
    setItems(items ?? []);
    setInv(inv ?? []);
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  async function upsert(item_id: string, qty_base: number) {
    const { error } = await supabase.from("inventory").upsert({ item_id, qty_base });
    if (error) return alert(error.message);
    await load();
  }

  const invMap = new Map(inv.map((r: any) => [r.item_id, Number(r.qty_base)]));

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventaire</h1>
          <p className="mt-1 text-sm text-white/70">Stock actuel (base uom par item). PF en unités, MP en g/ml/u.</p>
        </div>
        <Nav />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3">
        {items.map((it: any) => {
          const qty = invMap.get(it.id) ?? 0;
          return (
            <Card key={it.id} className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="font-semibold">{it.name}</div>
                <div className="mt-1 text-xs text-white/60">
                  {it.item_type} — base: {it.uom_base}
                </div>
              </div>
              <div className="flex flex-col gap-2 md:flex-row md:items-center">
                <div className="text-sm text-white/80 md:mr-3">{formatQty(qty, it.uom_base)}</div>
                <div className="flex gap-2">
                  <Input
                    defaultValue={qty}
                    type="number"
                    step="0.01"
                    onBlur={(e) => upsert(it.id, parseFloat((e.target as HTMLInputElement).value || "0"))}
                    className="w-44"
                  />
                  <Button variant="ghost" onClick={() => upsert(it.id, qty)}>
                    OK
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </main>
  );
}
