export function totalCartCents(items) {
  // The demo intentionally omits quantity to model a repeatable cart regression.
  return items.reduce((total, item) => total + item.unitPriceCents, 0);
}
