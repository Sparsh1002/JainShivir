import type { CSSProperties } from "react";

// Small charts made of boxes. Each one is a list with its numbers written out, so it can be read aloud and without colour.
// Every bar starts at zero, because a cut bar makes a small difference look big.
const length = (value: number, most: number) => ({ "--size": most > 0 ? Math.max(0, Math.min(1, value / most)) : 0 }) as CSSProperties;

type Column = { key: string; value: number; label: string; note: string; text: string };

// One column for each day. "text" is read aloud. "label" stands above the column and "note" below it, while there is room for them.
export function Columns({ items, most, label }: { items: Column[]; most?: number; label: string }) {
  const top = most ?? Math.max(1, ...items.map(({ value }) => value));
  const roomy = items.length <= 7;
  return (
    <figure className="chart-columns" data-roomy={roomy || undefined}>
      <figcaption>{label}</figcaption>
      <ol style={{ "--count": items.length } as CSSProperties}>
        {items.map(({ key, value, label: number, note, text }) => (
          <li key={key} style={length(value, top)} data-none={value === 0 || undefined}>
            <span className="sr-only">{text}</span>
            {roomy && <b aria-hidden="true">{number}</b>}
            <i aria-hidden="true" />
            {roomy && <small aria-hidden="true">{note}</small>}
          </li>
        ))}
      </ol>
      {!roomy && <p aria-hidden="true"><small>{items[0].note}</small><small>{items[items.length - 1].note}</small></p>}
    </figure>
  );
}

export type Row = { key: string; name: string; value: number; text: string };

// One line for each name, with the number at its end.
export function Rows({ items, most, label }: { items: Row[]; most?: number; label?: string }) {
  const top = most ?? Math.max(1, ...items.map(({ value }) => value));
  return (
    <figure className="chart-rows">
      {label && <figcaption>{label}</figcaption>}
      <ul>
        {items.map(({ key, name, value, text }) => (
          <li key={key} style={length(value, top)}><span><bdi>{name}</bdi> <b>{text}</b></span><i aria-hidden="true" /></li>
        ))}
      </ul>
    </figure>
  );
}

export type Share = { key: string; name: string; value: number; text: string };

// One bar for a whole and its parts. The parts are named below it in the same order.
export function Split({ parts }: { parts: Share[] }) {
  const shown = parts.map((part, index) => ({ ...part, step: index })).filter(({ value }) => value > 0);
  return (
    <div className="chart-split">
      <div aria-hidden="true">{shown.map(({ key, value, step }) => <i key={key} data-step={step} style={{ flexGrow: value }} />)}</div>
      <ul>{shown.map(({ key, name, text, step }) => <li key={key} data-step={step}><i aria-hidden="true" />{name} <b>{text}</b></li>)}</ul>
    </div>
  );
}
