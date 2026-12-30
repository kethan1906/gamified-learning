/** One picture per game, taken in the game itself by dev/covers.py. Game modules bring their own. */
const FILES = import.meta.glob<string>('./covers/*.webp', { eager: true, import: 'default' }), OWN = import.meta.glob<string>('../../modules/*/cover.webp', { eager: true, import: 'default' })
export const cover = (game: string) => FILES[`./covers/${game}.webp`] ?? OWN[`../../modules/${game}/cover.webp`] ?? ''
