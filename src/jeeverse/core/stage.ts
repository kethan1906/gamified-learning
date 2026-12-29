/** Renderer, camera and optional post effects, scaled to the device. Every game draws through one of these. */
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import type { Tier } from './settings'

const PIXELS: Record<Tier, number> = { low: 1.2, medium: 1.5, high: 2 }

/** Speed blur from the centre outwards, plus a light vignette. */
const LENS = {
  uniforms: { tDiffuse: { value: null }, uBlur: { value: 0 }, uShade: { value: 0.32 }, uCenter: { value: new THREE.Vector2(0.5, 0.52) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uBlur; uniform float uShade; uniform vec2 uCenter; varying vec2 vUv;
    void main(){ vec2 d=vUv-uCenter; float r=length(d*vec2(1.,.8)); vec3 c=vec3(0.); float k=uBlur*smoothstep(.22,.85,r);
      for(int i=0;i<8;i++){ c+=texture2D(tDiffuse, vUv-d*k*float(i)/8.).rgb; } c/=8.;
      c*=1.-uShade*smoothstep(.45,.95,r); gl_FragColor=vec4(c,1.); }`,
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2600)
  private composer: EffectComposer | null = null
  private lens: ShaderPass | null = null
  private scale = 1
  private slow = 0
  private readonly watcher: ResizeObserver
  /** 0 to 1. Only the High tier draws it. */
  blur = 0

  constructor(readonly canvas: HTMLCanvasElement, readonly tier: Tier, bloom = 0.35, vignette = 0.32) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: tier !== 'low', powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = tier !== 'low'
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    if (tier === 'high') {
      const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })
      this.composer = new EffectComposer(this.renderer, target)
      this.composer.addPass(new RenderPass(this.scene, this.camera))
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), bloom, 0.5, 0.95))
      this.composer.addPass(new OutputPass())
      this.lens = new ShaderPass(LENS)
      this.lens.uniforms.uShade.value = vignette
      this.composer.addPass(this.lens)
    }
    this.watcher = new ResizeObserver(() => { this.resize(); this.draw(0) })
    this.watcher.observe(canvas.parentElement!)
    this.resize()
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!
    if (!w || !h) return
    const ratio = Math.min(devicePixelRatio, PIXELS[this.tier]) * this.scale
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.composer?.setPixelRatio(ratio)
    this.composer?.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  render(dt = 0) {
    this.draw(dt)
    this.adapt(dt)
  }
  /** Resizing wipes the canvas, so whoever resizes must draw again before the browser shows it. */
  private draw(dt: number) {
    if (this.composer) { this.lens!.uniforms.uBlur.value = this.blur * 0.09; this.composer.render(dt) } else this.renderer.render(this.scene, this.camera)
  }

  /** When frames stay slower than about 42 fps for a while, draw fewer pixels instead of dropping frames. */
  private adapt(dt: number) {
    if (dt <= 0 || dt > 0.25) return
    // Very long frames count for more, so a weak device settles in a second and not in ten.
    this.slow = Math.min(1, this.slow * 0.97 + (dt > 0.045 ? 0.09 : dt > 0.024 ? 0.03 : 0))
    if (this.slow > 0.75 && this.scale > 0.55) { this.scale *= 0.85; this.slow = 0; this.resize(); this.draw(0) }
  }

  dispose() {
    this.watcher.disconnect()
    disposeTree(this.scene)
    this.scene.environment?.dispose()
    this.composer?.dispose()
    this.renderer.dispose()
  }
}

/** Free GPU memory. Shared assets are marked with userData.shared and stay cached. */
export const disposeTree = (root: THREE.Object3D) => root.traverse((o) => {
  const mesh = o as THREE.Mesh
  if (mesh.geometry && !mesh.geometry.userData.shared) mesh.geometry.dispose()
  for (const m of mesh.material ? [mesh.material].flat() : []) {
    if (m.userData.shared) continue
    for (const v of Object.values(m)) if (v instanceof THREE.Texture && !v.userData.shared) v.dispose()
    m.dispose()
  }
})
