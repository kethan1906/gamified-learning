/** Writes shared/games/catalogue.json from the games. Run it after a game or a level is added or renamed. */
import { writeFileSync } from 'node:fs'
import { catalogueOf } from './catalogueOf'

writeFileSync(new URL('../shared/games/catalogue.json', import.meta.url), catalogueOf())
