/** One per tab, so two tabs do not overwrite each other. */
const KEY = 'expression'

export function loadText(): string {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    // Browsers can block storage. The calculator works without it.
    return ''
  }
}

export function saveText(text: string) {
  try {
    // First, so text that is too big to save does not leave older text behind.
    sessionStorage.removeItem(KEY)
    sessionStorage.setItem(KEY, text)
  } catch {
    // Same as above: then a reload starts empty.
  }
}
