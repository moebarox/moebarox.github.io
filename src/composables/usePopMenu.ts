import { nextTick, onMounted, onUnmounted, ref, type Ref } from 'vue'
import { state } from '@/state'

/**
 * Shared behavior for the small corner popover menus (Sections, Settings):
 * a global hotkey toggles them, arrow keys cycle their items, Escape closes
 * and restores focus to the toggle, clicking outside closes.
 */
export function usePopMenu(options: {
  /** Single character, case-insensitive (e.g. 'm', 's'). */
  hotkey: string
  rootRef: Ref<HTMLElement | null>
  toggleRef: Ref<HTMLButtonElement | null>
  /** Container holding the menu's focusable items (rendered only when open). */
  panelRef: Ref<HTMLElement | null>
  focusableSelector?: string
}) {
  const open = ref(false)
  const selector = options.focusableSelector ?? 'button, input'

  function items(): HTMLElement[] {
    return Array.from(options.panelRef.value?.querySelectorAll<HTMLElement>(selector) ?? [])
  }

  async function setOpen(v: boolean, focusFirst = false) {
    open.value = v
    if (v && focusFirst) {
      await nextTick()
      items()[0]?.focus()
    }
  }

  function onDocClick(e: MouseEvent) {
    if (open.value && options.rootRef.value && !options.rootRef.value.contains(e.target as Node)) {
      void setOpen(false)
    }
  }

  /** Attach to the menu root's @keydown: arrows cycle through items. */
  function onMenuKeydown(e: KeyboardEvent) {
    if (!open.value) return
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const list = items()
    if (list.length === 0) return
    const idx = list.indexOf(document.activeElement as HTMLElement)
    const dir = e.key === 'ArrowDown' ? 1 : -1
    list[(idx + dir + list.length) % list.length].focus()
  }

  function onGlobalKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && open.value) {
      void setOpen(false)
      options.toggleRef.value?.focus()
      e.stopPropagation()
      return
    }
    if (e.key.toLowerCase() === options.hotkey.toLowerCase() && !state.activeModal) {
      const el = e.target as HTMLElement | null
      // Don't hijack keys aimed at form fields (settings checkboxes etc.).
      if (el?.closest('input, textarea, select')) return
      e.preventDefault()
      void setOpen(!open.value, true)
    }
  }

  onMounted(() => {
    document.addEventListener('click', onDocClick)
    document.addEventListener('keydown', onGlobalKeydown)
  })
  onUnmounted(() => {
    document.removeEventListener('click', onDocClick)
    document.removeEventListener('keydown', onGlobalKeydown)
  })

  return { open, setOpen, onMenuKeydown }
}
