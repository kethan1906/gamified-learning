/** The river valley. World x runs downstream; the far bank is towards negative z. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Forest, ground, rocks, type Tree, type TreeKind } from '../core/nature'
import { Sky, type Mood } from '../core/sky'
import type { Stage } from '../core/stage'
import { grainTexture, normalTexture, signTexture } from '../core/textures'
import { fbm, noise2, seeded, smoothstep } from '../sim/math'

export interface Rock { x: number; y: number; r: number; island?: boolean }
export interface RiverPlan {
  mood: Mood; width: number; rocks: Rock[]; current: (y: number) => number; bands: number[]
  buoys: { x: number; y: number; color: string }[]; jetties: { x: number; far: boolean; text: string; goal: boolean }[]
}
export const MARGIN = 9                       // water beyond the measured width, on each side

const post = (x: number, y: number, z: number, h: number, r = 0.14) => new THREE.CylinderGeometry(r, r, h, 8).translate(x, y, z)

export const buildRiver = async (stage: Stage, plan: RiverPlan) => {
  const { scene, tier } = stage
  const { width, mood } = plan
  const sky = new Sky(stage, mood)
  const rnd = seeded(23)
  const half = width / 2 + MARGIN
  const toZ = (y: number) => width / 2 - y

  const edge = (x: number) => (noise2(x / 24, 3) - 0.5) * 9 + (noise2(x / 7, 9) - 0.5) * 2.5
  const height = (x: number, z: number) => {
    const out = Math.abs(z) - half - edge(x + (z > 0 ? 500 : 0)) * 0.6 - 2.5
    const bank = -3.4 + 4.6 * smoothstep(-5, 5, out)
    return bank + smoothstep(4, 160, out) * (3 + 62 * fbm(x / 85 + 3, z / 85) * smoothstep(10, 200, out)) + 0.5 * noise2(x / 5, z / 5) * smoothstep(0, 8, out)
  }
  const area = { x0: -300, x1: 420, z0: -half - 280, z1: half + 180 }
  scene.add(ground(area, tier === 'low' ? 11 : 7, height, { low: '#5d8a3a', high: '#7e9a45', rock: '#8a7d68' }))

  // Mountains.
  for (const [k, radius, tall] of [[0, 900, 210], [1, 1350, 380]] as const) {
    const pos: number[] = [], idx: number[] = [], n = 120
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, valley = 0.15 + 0.85 * Math.abs(Math.cos(a)) ** 0.7
      pos.push(Math.sin(a) * radius + 60, -20, Math.cos(a) * radius, Math.sin(a) * radius + 60, tall * valley * (0.3 + 1.1 * fbm(Math.sin(a) * 4 + 3 + k * 7, Math.cos(a) * 4 + 5, 5)), Math.cos(a) * radius)
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(mood.horizon).lerp(new THREE.Color(mood.top), k ? 0.35 : 0.55).multiplyScalar(k ? 0.85 : 0.62), side: THREE.DoubleSide, fog: false })))
  }

  // Water. Ripples and foam are carried at the local current, using two offset phases so that shear never builds up.
  const stones = plan.rocks.slice(0, 16)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(720, half * 2 + 24, tier === 'low' ? 60 : 160, tier === 'low' ? 20 : 48).rotateX(-Math.PI / 2).translate(60, 0, 0), new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uNormal: { value: null }, uFoam: { value: null }, uTime: { value: 0 }, uTop: { value: new THREE.Color(mood.top) }, uHorizon: { value: new THREE.Color(mood.horizon) }, uSun: { value: new THREE.Color(mood.sun).multiplyScalar(mood.sunPower) },
      uDir: { value: sky.direction.clone() }, uHalf: { value: half }, uWidth: { value: width }, uBands: { value: new THREE.Vector3(...(plan.bands.length === 3 ? plan.bands : [plan.bands[0], plan.bands[0], plan.bands[0]])) },
      uRocks: { value: Array.from({ length: 16 }, (_, i) => { const r = stones[i]; return r ? new THREE.Vector3(r.x, toZ(r.y), r.r) : new THREE.Vector3(0, 9999, 0) }) },
      uBoat: { value: new THREE.Vector4() },
    }]),
    vertexShader: `uniform float uTime; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec3 p=position; p.y+=.07*sin(p.x*.32+uTime*1.3)+.05*sin(p.z*.45-uTime*1.1+p.x*.1); vW=p; vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uNormal,uFoam; uniform float uTime,uHalf,uWidth; uniform vec3 uTop,uHorizon,uSun,uDir,uBands,uRocks[16]; uniform vec4 uBoat; varying vec3 vW;
      #include <fog_pars_fragment>
      float flow(float z){ float y=uWidth*.5-z; float w=uWidth/3.; return uBands.x+(uBands.y-uBands.x)/(1.+exp(-(y-w)/1.5))+(uBands.z-uBands.y)/(1.+exp(-(y-2.*w)/1.5)); }
      vec3 ripple(vec2 p){ return texture2D(uNormal,p*.045).xyz*2.-1.+(texture2D(uNormal,p*.17+uTime*vec2(.004,.012)).xyz*2.-1.)*.8; }
      void main(){ float u=flow(vW.z); vec2 p=vW.xz; float T=6.; float a=fract(uTime/T),b=fract(uTime/T+.5); float m=abs(a*2.-1.);
        vec2 pa=p-vec2(u*(a-.5)*T,0.), pb=p-vec2(u*(b-.5)*T,0.)+vec2(37.,11.);
        vec3 n3=mix(ripple(pa),ripple(pb),m); vec3 n=normalize(vec3(n3.x*(.16+.05*u),1.,n3.y*(.16+.05*u)));
        vec3 V=normalize(cameraPosition-vW); float F=.03+.97*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y);
        vec3 sky=mix(uHorizon,uTop,pow(clamp(R.y,0.,1.),.5)); sky=mix(vec3(.10,.17,.08),sky,smoothstep(.02,.2+.1*n3.x,R.y));
        float bank=uHalf-abs(vW.z); vec3 deep=vec3(.012,.115,.13), shallow=vec3(.10,.30,.25); vec3 body=mix(shallow,deep,smoothstep(-2.,15.,bank)); body*=.8+.5*max(uDir.y,0.); body+=vec3(.02,.05,.05)*(n3.x+n3.y);
        vec3 c=mix(body,sky,clamp(F*.95,0.,1.)); c+=uSun*pow(max(dot(R,uDir),0.),260.)*1.6;
        float s=mix(texture2D(uFoam,pa*vec2(.022,.16)).r,texture2D(uFoam,pb*vec2(.022,.16)).r,m); float streak=smoothstep(.62,.8,s)*(.07+.08*u);
        float near=mix(texture2D(uFoam,pa*.16).r,texture2D(uFoam,pb*.16).r,m); float shore=smoothstep(4.5,-1.,bank);
        for(int i=0;i<16;i++){ vec2 d=p-uRocks[i].xy; d.x-=clamp(d.x,0.,u*3.)*.8; float r=length(d)-uRocks[i].z; shore=max(shore,smoothstep(2.2,-.2,r)); }
        float foam=clamp(streak+smoothstep(.52,.72,near+shore*.35)*shore,0.,1.); c=mix(c,vec3(.86,.92,.92)*(.55+.45*uSun*.3),foam*.8);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }))
  water.material.uniforms.uNormal.value = normalTexture(256, 8, 5, 5)
  water.material.uniforms.uFoam.value = grainTexture(256, 12, 0)
  water.frustumCulled = false
  scene.add(water)

  // Leaves and driftwood ride the river: the plainest sign of its velocity.
  const flotsam = Array.from({ length: tier === 'low' ? 60 : 130 }, () => ({ x: rnd() * 420 - 160, y: rnd() * (width + 8) - 4, turn: rnd() * 6, s: 0.5 + rnd() * 0.9, log: rnd() < 0.14 }))
  const leafShape = new THREE.Shape(); leafShape.moveTo(-0.35, 0); leafShape.quadraticCurveTo(0, 0.24, 0.35, 0); leafShape.quadraticCurveTo(0, -0.24, -0.35, 0)
  const leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(leafShape, 4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#b98a2c', roughness: 0.8, side: THREE.DoubleSide }), flotsam.length)
  const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 2.6, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5b4330', roughness: 1 }), flotsam.length)
  leaves.frustumCulled = logs.frustumCulled = false
  // Chevrons painted on the water drift with it too.
  const arrow = new THREE.Shape(); [[0, 0.9], [1.1, 0], [0, -0.9], [0.5, 0]].forEach(([x, y], i) => (i ? arrow.lineTo(x, y) : arrow.moveTo(x, y)))
  const marks = Array.from({ length: 48 }, (_, i) => ({ x: ((i % 8) / 8) * 420 - 160 + (i % 3) * 9, y: ((Math.floor(i / 8) + 0.5) / 6) * width }))
  const chevrons = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), marks.length)
  chevrons.frustumCulled = false
  scene.add(leaves, logs, chevrons)
  const drift = (dt: number, time: number) => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
    const wrap = (x: number) => (x > 260 ? x - 420 : x)
    flotsam.forEach((f, i) => {
      f.x = wrap(f.x + plan.current(f.y) * dt)
      const at = new THREE.Vector3(f.x, 0.09 + 0.04 * Math.sin(time * 1.4 + i), toZ(f.y))
      m.compose(at, q.setFromAxisAngle(up, f.turn + time * 0.12), new THREE.Vector3(f.s, f.s, f.s))
      leaves.setMatrixAt(i, f.log ? new THREE.Matrix4().makeScale(0, 0, 0) : m)
      logs.setMatrixAt(i, f.log ? m : new THREE.Matrix4().makeScale(0, 0, 0))
    })
    marks.forEach((c, i) => { const u = plan.current(c.y); c.x = wrap(c.x + u * dt); chevrons.setMatrixAt(i, m.makeScale(0.6 + u * 0.28, 1, 0.8).setPosition(c.x, 0.2, toZ(c.y))) })
    leaves.instanceMatrix.needsUpdate = logs.instanceMatrix.needsUpdate = chevrons.instanceMatrix.needsUpdate = true
  }

  // Rocks, islands, buoys and jetties.
  const place = plan.rocks.flatMap((r) => (r.island ? Array.from({ length: 9 }, (_, i) => ({ x: r.x + Math.cos(i * 0.7) * r.r * 0.72, y: 0.1, z: toZ(r.y) + Math.sin(i * 0.7) * r.r * 0.72, r: r.r * 0.36 })) : [{ x: r.x, y: -0.1, z: toZ(r.y), r: r.r * 1.15 }]))
  for (let i = 0; i < 90; i++) { const x = rnd() * 460 - 180, s = rnd() < 0.5 ? -1 : 1; place.push({ x, y: -0.3, z: s * (half + 1 + edge(x + (s > 0 ? 500 : 0)) * 0.6 + rnd() * 3.5), r: 0.5 + rnd() ** 2 * 2.2 }) }
  scene.add(rocks(place, '#8d877b'))
  const trees: Tree[] = []
  for (const r of plan.rocks.filter((k) => k.island)) {
    const top = new THREE.Mesh(new THREE.SphereGeometry(r.r * 0.92, 24, 10, 0, 6.3, 0, 1.2), new THREE.MeshStandardMaterial({ color: '#6b8c3e', roughness: 1 }))
    top.scale.y = 0.24
    top.position.set(r.x, 0.2, toZ(r.y))
    scene.add(top)
    for (let i = 0; i < 6; i++) trees.push({ kind: i % 2 ? 'bush' : 'pine', x: r.x + (rnd() - 0.5) * r.r, y: 1.4, z: toZ(r.y) + (rnd() - 0.5) * r.r, scale: 0.6 + rnd() * 0.5, turn: rnd() * 6 })
  }
  const floats = plan.buoys.map((b) => {
    const g = new THREE.Group()
    const body = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.75, 0.9, 0.7, 18).translate(0, 0.2, 0), new THREE.ConeGeometry(0.62, 1.7, 18).translate(0, 1.35, 0)])!, new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.4 }))
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8).translate(0, 2.3, 0), new THREE.MeshStandardMaterial({ color: '#fff', emissive: b.color, emissiveIntensity: 4 }))
    body.castShadow = true
    g.add(body, lamp)
    g.position.set(b.x, 0, toZ(b.y))
    scene.add(g)
    return g
  })
  for (const j of plan.jetties) {
    const g = new THREE.Group(), sign = j.far ? -1 : 1, len = MARGIN + 6
    const deck: THREE.BufferGeometry[] = []
    for (let k = 0; k < len / 0.42; k++) deck.push(new THREE.BoxGeometry(4.4, 0.12, 0.36).translate((k % 3) * 0.04, 0.95, sign * (k * 0.42)))
    const legs = [-1.9, 1.9].flatMap((x) => [0.4, 5, 10].map((d) => post(x, 0.1, sign * d, 3.4)))
    const wood = new THREE.Mesh(mergeGeometries([...deck, ...legs.map((l) => l.toNonIndexed()).map((l) => { l.setIndex([...Array(l.attributes.position.count).keys()]); return l })])!, new THREE.MeshStandardMaterial({ color: '#9b7550', roughness: 0.9, map: grainTexture(128, 8, 0.5) }))
    wood.castShadow = wood.receiveShadow = true
    const board = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.7), new THREE.MeshBasicMaterial({ map: signTexture([j.text], j.goal ? '#e2571b' : '#14181d', '#fff7ea', 768, 204), side: THREE.DoubleSide }))
    board.position.set(0, 5.2, sign * 5)
    const poles = new THREE.Mesh(mergeGeometries([post(-3, 3, sign * 5, 5.6, 0.1), post(3, 3, sign * 5, 5.6, 0.1)])!, new THREE.MeshStandardMaterial({ color: '#30363c' }))
    g.add(wood, board, poles)
    if (j.goal) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 60, 24, 1, true).translate(0, 30, 0), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float vY; void main(){ vY=position.y/60.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'varying float vY; void main(){ gl_FragColor=vec4(1.,.36,.08,.5*pow(1.-vY,2.)); }',
      }))
      g.add(beam)
    }
    g.position.set(j.x, 0, toZ(j.far ? width : 0) + (j.far ? -3 : 3))
    scene.add(g)
  }

  const kinds: TreeKind[] = ['oak', 'ash', 'pine', 'bush', 'bush']
  const wanted = { low: 420, medium: 900, high: 1500 }[tier]
  for (let i = 0; trees.length < wanted && i < wanted * 5; i++) {
    const x = rnd() * 680 - 280, s = rnd() < 0.5 ? -1 : 1, z = s * (half + 5 + rnd() ** 2 * 150)
    const y = height(x, z)
    if (y < 0.7 || plan.jetties.some((j) => Math.abs(j.x - x) < 7 && Math.abs(z) < half + 22)) continue
    trees.push({ kind: kinds[Math.floor(rnd() * kinds.length)], x, y: y - 0.2, z, scale: 0.8 + rnd() * 0.8, turn: rnd() * 6.28 })
  }
  const shade = new THREE.Color(mood.sun).multiplyScalar(0.16 * mood.sunPower).add(new THREE.Color(mood.horizon).multiplyScalar(0.5))
  const forest = await Forest.create(stage, trees, shade)
  scene.add(forest.group)

  return {
    toZ,
    update: (eye: THREE.Vector3, focus: THREE.Vector3, time: number, dt: number) => {
      sky.follow(focus, time)
      forest.update(eye)
      water.material.uniforms.uTime.value = time
      drift(dt, time)
      floats.forEach((f, i) => { f.position.y = 0.1 * Math.sin(time * 1.6 + i); f.rotation.set(0.08 * Math.sin(time * 1.2 + i), 0, 0.08 * Math.cos(time * 1.4 + i)) })
    },
  }
}
