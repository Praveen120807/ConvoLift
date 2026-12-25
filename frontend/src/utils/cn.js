/**
 * Joins truthy class names into a single string.
 * Lightweight alternative to clsx for predictable Tailwind class composition.
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}
