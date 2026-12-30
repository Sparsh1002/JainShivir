"use client";

import { Component, type ReactNode } from "react";
import { useNet } from "./net";
import { reportError } from "./track";
import { CouldNotLoad } from "./trouble";

export type SectionText = { loading: string; failed: string; retry: string };

// A download can fail on a weak connection. Only the part that needed it shows the problem.
export class SectionGuard extends Component<{ text: Omit<SectionText, "loading">; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(error: unknown) {
    reportError("render", error);
  }
  render() {
    const { text, children } = this.props;
    if (!this.state.broken) return children;
    return <Broken text={text} />;
  }
}

// Only a new start of the page can load the missing part again. That needs a tap, because something typed elsewhere would be lost.
function Broken({ text }: { text: Omit<SectionText, "loading"> }) {
  const online = useNet() === "online";
  return online
      ? <CouldNotLoad onRetry={online ? () => window.location.reload() : undefined}>{text.failed}</CouldNotLoad>
      : <CouldNotLoad />;
}
