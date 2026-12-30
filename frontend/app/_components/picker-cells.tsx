"use client";

import type { CSSProperties, KeyboardEvent, ReactNode } from "react";

export type Cell = { key: string | number; text: ReactNode; label?: string; chosen?: boolean; today?: boolean; off?: boolean; start?: boolean };

// The boxes to choose from: days, months, years, hours, and minutes. One of them, "start", can be reached with Tab, and the arrow keys go on from there.
export function PickerCells({ label, columns, rows, heads, onKey, onPick }: {
  label: string; columns: number; rows: (Cell | null)[][]; heads?: { text: string; label: string }[];
  onKey: (event: KeyboardEvent) => void; onPick: (key: Cell["key"]) => void;
}) {
  return (
    <div className="picker-grid" role="grid" aria-label={label} style={{ "--columns": columns } as CSSProperties} onKeyDown={onKey}>
      {heads && <div role="row">{heads.map(({ text, label: name }) => <span role="columnheader" aria-label={name} key={name}>{text}</span>)}</div>}
      {rows.map((row, index) => (
        <div role="row" key={index}>
          {row.map((cell, place) => (
            <div role="gridcell" aria-selected={cell ? Boolean(cell.chosen) : undefined} key={place}>
              {cell && (
                <button type="button" className="picker-cell" tabIndex={cell.start ? 0 : -1} data-start={cell.start || undefined} data-chosen={cell.chosen || undefined}
                  aria-current={cell.today ? "date" : undefined} aria-label={cell.label} disabled={cell.off} onClick={() => onPick(cell.key)}>{cell.text}</button>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export const rowsOf = <T,>(items: T[], columns: number) => Array.from({ length: Math.ceil(items.length / columns) }, (_, row) => items.slice(row * columns, (row + 1) * columns));
