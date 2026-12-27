/** Models are fetched once and shared by every scene. */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import carHigh from '../assets/car-high.glb?url'
import carLow from '../assets/car-low.glb?url'
import impostors from '../assets/impostors.webp?url'
import trees from '../assets/trees.glb?url'

export type AssetName = 'carHigh' | 'carLow' | 'trees'
const URLS: Record<AssetName, string> = { carHigh, carLow, trees }
const models = new Map<AssetName, Promise<THREE.Group>>()

export const model = (name: AssetName) => {
  let found = models.get(name)
  if (!found) {
    const url = URLS[name]
    const loader = new GLTFLoader()
      // Plain image elements decode the textures: unlike the default loader, they work under a strict content policy.
      .register((parser) => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'jeeverse_plain_textures' } })
    // An embedded model is unpacked here, because a strict content policy may refuse to fetch a data: address.
    const file = url.startsWith('data:') ? loader.parseAsync(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer, '') : loader.loadAsync(url)
    found = file.then(({ scene }) => {
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        m.geometry.userData.shared = true
        for (const mat of [m.material].flat()) { mat.userData.shared = true; for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.userData.shared = true }
      })
      return scene
    })
    found.catch(() => models.delete(name))
    models.set(name, found)
  }
  return found
}

let atlas: Promise<THREE.Texture> | null = null
export const treeAtlas = () => (atlas ??= new THREE.TextureLoader().loadAsync(impostors).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true; return t }))
