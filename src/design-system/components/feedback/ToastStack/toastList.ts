import type { ToastItem } from "./ToastStack";

/** A toast as drawn: one still in `items`, or one leaving (its exit still running). */
export type DrawnToast = { item: ToastItem; leaving: boolean };

/**
 * **What to draw** after `next` replaced the list: every toast of `next` in
 * its order, and every one that just left kept where it was (before the
 * toast that followed it), marked `leaving` until its exit ends. A key that
 * comes back while leaving is simply shown again. Pure.
 */
export const withLeaving = (drawn: readonly DrawnToast[], next: readonly ToastItem[]): DrawnToast[] => {
  const nextKeys = new Set(next.map((item) => item.key));
  const before = new Map<string, DrawnToast[]>();
  let pending: DrawnToast[] = [];
  for (const entry of drawn) {
    if (nextKeys.has(entry.item.key)) {
      before.set(entry.item.key, pending);
      pending = [];
    } else {
      pending.push({ item: entry.item, leaving: true });
    }
  }
  return [...next.flatMap((item) => [...(before.get(item.key) ?? []), { item, leaving: false }]), ...pending];
};
