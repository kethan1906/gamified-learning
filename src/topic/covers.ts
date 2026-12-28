/** One picture per game, taken in the game itself by dev/covers.py. */
const FILES = import.meta.glob<string>('./covers/*.webp', { eager: true, import: 'default' })
export const cover = (game: string) => FILES[`./covers/${game}.webp`] ?? ''
