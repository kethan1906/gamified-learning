# Games in a folder of their own

One folder is one game. Make one with `npm run game:new -- <id> "<Name>" <topic>`, and check it with `npm run game:test -- <id>`.

| File | Holds |
| --- | --- |
| `rules.ts` | Texts, levels and how a move is judged |
| `scene.ts` | The 3D drawing |
| `cover.webp` | The picture on the tile, 800 × 500 |
| `NOTES.md` | Who made it, sources and licences |

`index.ts` and `scenes.ts` beside the folders are written by `npm run games`. Do not edit them.

Everything else is in the [developer guide](../docs/DEVELOPER-GUIDE.md).
