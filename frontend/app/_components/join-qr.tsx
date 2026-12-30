"use client";

import { useEffect, useState } from "react";

// A phone camera opens the join link from this square. The code that draws it is downloaded only in a lobby.
export function JoinQr({ link, label }: { link: string; label: string }) {
  const [square, setSquare] = useState<{ size: number; path: string } | null>(null);
  useEffect(() => {
    let current = true;
    void import("qrcode-generator").then(({ default: qrcode }) => {
      const code = qrcode(0, "M");
      code.addData(link);
      code.make();
      const size = code.getModuleCount();
      let path = "";
      for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) if (code.isDark(row, column)) path += `M${column} ${row}h1v1h-1z`;
      if (current) setSquare({ size, path });
    }, () => undefined);
    return () => { current = false; };
  }, [link]);
  if (!square) return null;
  return (
    <figure className="join-qr">
      <svg viewBox={`-3 -3 ${square.size + 6} ${square.size + 6}`} role="img" aria-label={label} shapeRendering="crispEdges"><path d={square.path} /></svg>
      <figcaption aria-hidden="true">{label}</figcaption>
    </figure>
  );
}
