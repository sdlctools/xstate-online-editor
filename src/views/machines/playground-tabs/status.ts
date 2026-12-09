/** An actor's status word, and the design system's state badge for it (as the Playground's simulation panel has them). */
export type StatusWord = "active" | "done" | "error" | "stopped";

export const BADGE = { active: "running", done: "done", error: "failed", stopped: "cancelled" } as const;

export const statusWord = (status: string): StatusWord => (status in BADGE ? (status as StatusWord) : "active");

/** A value as JSON, two-space indented (`undefined` as its word). */
export const json = (value: unknown) => JSON.stringify(value, null, 2) ?? "undefined";
