/** Sky, sun, fog and reflections from one short description, so that everything in a scene shares the same light. */
import * as THREE from 'three'
import type { Stage } from './stage'

export interface Mood {
  top: string; horizon: string; ground: string; sun: string; sunAt: [azimuth: number, height: number]; sunPower: number
  ambient: number; fog: number; exposure: number; clouds: number; stars?: number; fogColor?: string
}

export class Sky {
  readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  readonly sun: THREE.DirectionalLight
  readonly direction: THREE.Vector3

  constructor(private readonly stage: Stage, readonly mood: Mood) {
    const { scene, renderer, tier } = stage
    const [azimuth, height] = mood.sunAt.map((d) => (d * Math.PI) / 180)
    this.direction = new THREE.Vector3(Math.sin(azimuth) * Math.cos(height), Math.sin(height), Math.cos(azimuth) * Math.cos(height))
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(mood.top) }, uHorizon: { value: new THREE.Color(mood.horizon) }, uGround: { value: new THREE.Color(mood.ground) },
        uSun: { value: new THREE.Color(mood.sun) }, uDir: { value: this.direction }, uClouds: { value: mood.clouds }, uStars: { value: mood.stars ?? 0 }, uTime: { value: 0 },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }',
      fragmentShader: `varying vec3 vDir; uniform vec3 uTop,uHorizon,uGround,uSun,uDir; uniform float uClouds,uStars,uTime;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.07+9.; a*=.5; } return s; }
        void main(){ vec3 d=normalize(vDir); float y=d.y; float s=max(dot(d,uDir),0.);
          vec3 c=mix(uHorizon,uTop,pow(clamp(y,0.,1.),.5)); c=mix(c,uGround,smoothstep(0.,-.18,y));
          c+=uSun*(pow(s,5.)*.22+pow(s,48.)*.5)*smoothstep(-.12,.1,y);
          if(y>.015){ vec2 p=d.xz/(y+.16)*1.35+uTime*.004; float f=fbm(p); float k=smoothstep(1.-uClouds,1.35-uClouds,f+.18)*smoothstep(.015,.2,y);
            float lit=fbm(p+uDir.xz*.35); vec3 cl=mix(mix(uHorizon,uTop,.45)*.75, uSun*.5+uHorizon*.75, clamp(.55+(f-lit)*2.2,0.,1.)); c=mix(c,cl,k*.85); }
          c+=uSun*smoothstep(.99965,.9999,s)*9.*(1.-uStars);
          if(uStars>0.&&y>.02){ vec2 g=vec2(atan(d.x,d.z)*90.,y*120.); vec2 i=floor(g); float r=h(i); c+=uStars*step(.985,r)*smoothstep(.45,.05,length(fract(g)-.5))*(r-.98)*50.*smoothstep(.02,.35,y); }
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }))
    this.dome.frustumCulled = false
    this.dome.renderOrder = -10
    scene.add(this.dome)
    scene.fog = new THREE.FogExp2(new THREE.Color(mood.fogColor ?? mood.horizon), mood.fog)
    renderer.toneMappingExposure = mood.exposure

    const capture = new THREE.Scene()
    const copy = this.dome.clone()
    copy.scale.setScalar(0.02)
    capture.add(copy)
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(capture, 0.01, 0.1, 100).texture
    scene.environmentIntensity = mood.ambient
    pmrem.dispose()

    this.sun = new THREE.DirectionalLight(mood.sun, mood.sunPower)
    if (tier !== 'low') {
      this.sun.castShadow = true
      this.sun.shadow.mapSize.setScalar(tier === 'high' ? 2048 : 1024)
      const cam = this.sun.shadow.camera
      cam.left = cam.bottom = -45; cam.right = cam.top = 45; cam.near = 1; cam.far = 260
      this.sun.shadow.bias = -0.0006
      this.sun.shadow.normalBias = 0.06
    }
    scene.add(this.sun, this.sun.target)
  }

  /** Keep the shadow box around the action, moved in whole texels so that shadow edges do not crawl. */
  follow(at: THREE.Vector3, time: number) {
    const texel = 90 / this.sun.shadow.mapSize.x
    const [x, z] = [Math.round(at.x / texel) * texel, Math.round(at.z / texel) * texel]
    this.sun.target.position.set(x, at.y, z)
    this.sun.position.set(x, at.y, z).addScaledVector(this.direction, 130)
    this.dome.material.uniforms.uTime.value = time
    this.dome.position.copy(this.stage.camera.position)
  }
}

export const MOODS = {
  coast: { top: '#2d6fa8', horizon: '#f3c08a', ground: '#8a7a62', sun: '#ffd2a0', sunAt: [128, 15], sunPower: 4.6, ambient: 0.85, fog: 0.0016, exposure: 0.95, clouds: 0.5, fogColor: '#e2b58c' },
  night: { top: '#060b1c', horizon: '#1d2c4d', ground: '#070910', sun: '#9db8ff', sunAt: [-30, 40], sunPower: 0.7, ambient: 0.9, fog: 0.0019, exposure: 1.15, clouds: 0.35, stars: 1, fogColor: '#131d36' },
  rain: { top: '#3c4a56', horizon: '#8d9aa2', ground: '#3c4144', sun: '#dfe8ee', sunAt: [60, 48], sunPower: 1.3, ambient: 1.0, fog: 0.0036, exposure: 0.95, clouds: 0.85, fogColor: '#7f8c94' },
  alpine: { top: '#1f6fc4', horizon: '#c4def0', ground: '#6b7a5c', sun: '#fff2dc', sunAt: [-50, 38], sunPower: 4, ambient: 0.75, fog: 0.0011, exposure: 0.9, clouds: 0.45, fogColor: '#b9d3e6' },
  river: { top: '#2f86c8', horizon: '#d9ecf0', ground: '#4c6b52', sun: '#fff0d0', sunAt: [-35, 42], sunPower: 3.8, ambient: 0.8, fog: 0.0017, exposure: 0.9, clouds: 0.5, fogColor: '#c2dce2' },
  dawn: { top: '#4a6fa5', horizon: '#ffd3b0', ground: '#6b6a58', sun: '#ffc48a', sunAt: [25, 14], sunPower: 3.8, ambient: 0.85, fog: 0.0024, exposure: 0.95, clouds: 0.55, fogColor: '#eac3a6' },
  storm: { top: '#33454f', horizon: '#9fb0b0', ground: '#3f4c44', sun: '#e6eee6', sunAt: [-70, 45], sunPower: 1.6, ambient: 1.0, fog: 0.0034, exposure: 0.95, clouds: 0.9, fogColor: '#93a3a3' },
} satisfies Record<string, Mood>
