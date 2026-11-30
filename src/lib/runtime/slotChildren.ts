import { Comment, Fragment, Text, cloneVNode, h, type VNode } from 'vue'

/**
 * Assigns the vnodes a named slot rendered to the custom element's slot `slotName`.
 *
 * Vue slot functions can return more than plain element vnodes: `v-for` and multi-root
 * `<template v-if>` produce Fragments, bare text produces Text vnodes, and a false `v-if`
 * produces a Comment placeholder. Only element and component vnodes can carry a `slot`
 * attribute, so this:
 * - keeps Fragments as Fragments (with their key) and rewrites only their children, so
 *   keyed `v-for` content keeps its own key scope and never collides with other slots,
 * - drops Comments and whitespace-only text,
 * - clones element and component vnodes with `slot` set (keeping keys and refs),
 * - wraps non-blank text in `<span slot="...">`.
 */
export function assignSlot(vnodes: VNode[], slotName: string): VNode[] {
  return [h(Fragment, { key: `slot:${slotName}` }, assignChildren(vnodes, slotName))]
}

function assignChildren(vnodes: VNode[], slotName: string): VNode[] {
  const out: VNode[] = []
  for (const vnode of vnodes) {
    if (vnode.type === Comment) continue
    if (vnode.type === Fragment) {
      if (Array.isArray(vnode.children)) {
        out.push(
          h(
            Fragment,
            { key: vnode.key ?? undefined },
            assignChildren(vnode.children as VNode[], slotName),
          ),
        )
      }
      continue
    }
    if (vnode.type === Text) {
      const text = typeof vnode.children === 'string' ? vnode.children : ''
      if (text.trim() !== '') out.push(h('span', { slot: slotName }, text))
      continue
    }
    out.push(cloneVNode(vnode, { slot: slotName }))
  }
  return out
}
