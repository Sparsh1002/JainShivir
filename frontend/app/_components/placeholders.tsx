import type { ReactNode } from "react";
import { Kamal } from "./kamal";

export { Loading } from "./skeleton";

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty"><Kamal mood="think" /><p>{children}</p></div>;
}
