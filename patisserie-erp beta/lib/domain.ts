export type ItemType = "MP" | "PF";
export type BaseUom = "g" | "ml" | "u";

export type Item = {
  id: string;
  sku: string;
  name: string;
  item_type: ItemType;
  uom_base: BaseUom;
};

export type Recipe = {
  id: string;
  code: string;
  name: string;
  output_item_id: string;
  yield_qty: number;
  yield_uom: "u";
};

export type RecipeComponent = {
  id: string;
  recipe_id: string;
  item_id: string;
  qty: number;
  uom: string; // g, kg, ml, l, u
};

export type Inventory = {
  item_id: string;
  qty_base: number;
};

export type Event = {
  id: string;
  title: string;
  event_date: string;
};

export type EventLine = {
  id: string;
  event_id: string;
  output_item_id: string;
  qty: number;
};

export function toBaseQty(qty: number, uom: string): number {
  const u = (uom || "").toLowerCase();
  if (u === "g") return qty;
  if (u === "kg") return qty * 1000;
  if (u === "ml") return qty;
  if (u === "l") return qty * 1000;
  if (u === "u" || u === "unit" || u === "units") return qty;
  return qty;
}

export function formatQty(qtyBase: number, base: BaseUom): string {
  if (base === "g") return qtyBase >= 1000 ? `${(qtyBase / 1000).toFixed(2)} kg` : `${Math.round(qtyBase)} g`;
  if (base === "ml") return qtyBase >= 1000 ? `${(qtyBase / 1000).toFixed(2)} L` : `${Math.round(qtyBase)} ml`;
  return `${Math.round(qtyBase)} u`;
}
