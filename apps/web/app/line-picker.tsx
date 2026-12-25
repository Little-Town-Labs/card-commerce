import type { Line } from '@card/contracts';
export function UnitFields({
  lines,
}: {
  lines: { skuId: string; code: string; name: string; max: number }[];
}) {
  return (
    <div>
      {lines
        .filter((l) => l.max > 0)
        .map((l) => (
          <label key={l.skuId} className="row unitField">
            <span className="grow">
              <b>{l.name}</b>
              <small>
                {l.code} · {l.max} eligible
              </small>
            </span>
            <input
              aria-label={'Units of ' + l.code}
              type="number"
              name={l.skuId}
              min={0}
              max={l.max}
              defaultValue={0}
            />
          </label>
        ))}
    </div>
  );
}
export function chosenUnits(f: FormData, lines: Line[]) {
  const items = lines
    .map((l) => ({ skuId: l.skuId, quantity: Number(f.get(l.skuId)) }))
    .filter((l) => l.quantity > 0);
  if (!items.length) throw Error('Enter at least one quantity.');
  return items;
}
