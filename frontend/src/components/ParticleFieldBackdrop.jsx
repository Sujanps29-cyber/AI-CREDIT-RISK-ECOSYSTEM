import { useEffect, useRef } from 'react'

// Structured 196 x 104 parametric grid = 20,384 crisp woven particle points
const COLS = 196
const ROWS = 104
const N = COLS * ROWS

const VS = `#version 300 es
precision highp float;
in vec2 aGrid;
in vec4 aRand;
uniform float uTime,uScroll,uVel,uAspect,uDpr,uIntensity;
uniform vec2 uMouse,uMouseVel,uDrag;
out vec3 vCol;
out float vAlpha;
out float vGlow;

const float PI = 3.14159265;
const vec3 DEEP_SLATE = vec3(0.32, 0.36, 0.46);
const vec3 PLATINUM   = vec3(0.96, 0.97, 0.99);
const vec3 CHAMPAGNE  = vec3(0.88, 0.70, 0.36);
const vec3 STEEL_ICE  = vec3(0.34, 0.68, 0.88);
const vec3 EMERALD    = vec3(0.10, 0.76, 0.54);

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float h(float n) {
  return fract(sin(n * 12.9898 + 4.1) * 43758.5453);
}

vec3 curl(vec3 p, float t) {
  float a = cos(p.x * 1.8 + p.y * 1.2 + t * 0.5);
  float b = cos(p.z * 1.5 + p.x * 1.3 - t * 0.7);
  float c = cos(p.y * 1.6 + p.z * 1.1 + t);
  return vec3(1.2 * a - 1.5 * b, 1.1 * c - 1.8 * a, 1.3 * b - 1.6 * c);
}

void form(int c, vec2 gv, vec3 r, out vec3 p, out vec4 tn, out float br, out float sizeMul) {
  float u = gv.x;         // [-1, 1] across grid columns
  float v = gv.y;         // [-1, 1] across grid rows
  float u01 = u * 0.5 + 0.5;
  float v01 = v * 0.5 + 0.5;
  float w = r.z;
  // Span full viewport width edge-to-edge across widescreen desktops
  float xSpan = 0.56 * uAspect * 5.65;
  tn = vec4(0.0);
  br = 1.0;
  sizeMul = 1.0;

  if (c == 0) {
    // FORM 0: Full-Width 3D Woven Dotted Silk-Wave Mesh (Silky Diagonal Flow, Zero Caustic Glare)
    float bandSpread = 1.48 + 0.18 * sin(u * 1.4 - uTime * 0.22);
    float w1 = sin(u * 2.15 - v * 0.62 - uTime * 0.36) * 0.52;
    float w2 = cos(u * 3.10 + v * 0.52 + uTime * 0.24) * 0.22;
    float sweep = u * 0.24;
    float x = u * xSpan + sin(v * 2.4 + u * 0.9 - uTime * 0.26) * 0.22;
    float y = v * bandSpread + w1 + w2 + sweep;
    float z = cos(u * 2.05 - v * 0.68 - uTime * 0.30) * 0.78 + sin(u * 3.35 + v * 0.85 - uTime * 0.22) * 0.26;
    vec3 q = vec3(x, y, z);
    q.xz = rot(0.06 * sin(uTime * 0.16)) * q.xz;
    q.yz = rot(-0.18 + 0.04 * cos(uTime * 0.20)) * q.yz;
    p = q;
    float ridge = clamp((w1 + w2) * 0.78 + 0.50, 0.0, 1.0);
    float depthBand = clamp(sin(u * 2.6 - v * 1.6 + uTime * 0.28) * 0.5 + 0.5, 0.0, 1.0);
    vec3 cMix = mix(CHAMPAGNE, STEEL_ICE, smoothstep(0.50, 1.0, depthBand) * (1.0 - ridge) * 0.85);
    cMix = mix(cMix, EMERALD, smoothstep(0.64, 1.0, sin(u * 1.8 + v * 2.1 - uTime * 0.22) * 0.5 + 0.5) * 0.34);
    tn = vec4(cMix, 0.56 + ridge * 0.36);
    br = 0.96 + ridge * 1.08;
    sizeMul = 1.18 + ridge * 0.28;
  } else if (c == 1) {
    // FORM 1: Five Stratified Floating Risk Horizons (Scrolled Section 1)
    float k = mod(floor(v01 * 104.0), 5.0);
    float subV = (fract(v01 * 20.8) - 0.5) * 0.55;
    float x = u * xSpan * 0.94;
    float y = (k - 2.0) * 0.72 + subV * 0.5 + 0.24 * sin(u * 2.4 + k * 1.4 + uTime * 0.35);
    float z = 1.25 - k * 0.75 + 0.32 * cos(u * 2.1 - uTime * 0.3);
    vec3 q = vec3(x, y, z);
    q.xz = rot(0.24) * q.xz;
    p = q;
    float sweep = mod(uTime * 0.65, 6.0) - (k + 0.5);
    float lit = exp(-sweep * sweep * 1.2);
    tn = vec4(mix(CHAMPAGNE, PLATINUM, lit), 0.35 + lit * 0.55);
    br = 0.78 + 1.35 * lit;
    sizeMul = 1.15;
  } else if (c == 2) {
    // FORM 2: Dual SHAP Attribution Counter-Helix (Scrolled Section 2)
    float arm = mod(floor(v01 * 104.0), 2.0) * 2.0 - 1.0;
    float t = u * 2.9;
    float rad = 1.1 + 0.28 * cos(t * 1.1 + uTime * 0.35);
    float ang = t * 2.2 + arm * PI * 0.5 + uTime * 0.32;
    float spread = v * 0.26;
    vec3 q = vec3(u * xSpan * 0.88, cos(ang) * (rad + spread), sin(ang) * (rad + spread));
    q.xy = rot(0.18) * q.xy;
    p = q;
    float pulse = 0.5 + 0.5 * sin(t * 2.4 - uTime * 1.4);
    tn = vec4(arm > 0.0 ? CHAMPAGNE : EMERALD, 0.48 + 0.44 * pulse);
    br = 0.85 + pulse * 0.92;
    sizeMul = 1.20;
  } else if (c == 3) {
    // FORM 3: Quad-Ribbon 3D Torus Braid (Scrolled Section 3)
    float k = mod(floor(v01 * 104.0), 4.0);
    float th = u01 * 2.0 * PI;
    float R = 1.72, tr = 0.52;
    float ph = k * PI * 0.5 + th * 1.5 + uTime * 0.24 + v * 0.42;
    float rr = tr + (w - 0.5) * 0.14;
    vec3 q = vec3((R + rr * cos(ph)) * cos(th), (R + rr * cos(ph)) * sin(th), rr * sin(ph));
    q.yz = rot(1.02) * q.yz;
    q.xz = rot(uTime * 0.14) * q.xz;
    p = q;
    float hl = 0.5 + 0.5 * sin(ph + th);
    tn = vec4(mix(PLATINUM, STEEL_ICE, hl), 0.42);
    br = 0.85 + 0.75 * hl;
    sizeMul = 1.18;
  } else if (c == 4) {
    // FORM 4: CrEdEnCe Sovereign Mobius Ribbon Vault (Scrolled Safeguard Section)
    float uAng = u01 * 2.0 * PI + uTime * 0.18;
    float halfTwist = uAng * 0.5;
    float width = v * 0.62;
    float majorR = 1.95;
    vec3 q = vec3(
      (majorR + width * cos(halfTwist)) * cos(uAng),
      (majorR + width * cos(halfTwist)) * sin(uAng),
      width * sin(halfTwist) + (w - 0.5) * 0.1
    );
    q.xz = rot(0.45) * q.xz;
    q.yz = rot(-0.34 + sin(uTime * 0.2) * 0.08) * q.yz;
    p = q;
    float rim = smoothstep(0.25, 0.56, abs(width));
    float travel = exp(-pow(sin(uAng * 2.0 - uTime * 0.9), 2.0) * 4.0);
    tn = vec4(mix(CHAMPAGNE, EMERALD, 0.35 + 0.35 * sin(uAng + uTime * 0.3)), clamp(rim * 0.85 + travel * 0.45, 0.0, 1.0));
    br = 0.8 + rim * 0.95 + travel * 0.8;
    sizeMul = 1.22;
  } else {
    // FORM 5: Obsidian Eclipse Horizon & Rising Capital Motes (Scrolled Bottom / Footer)
    float th = u * 0.72;
    vec3 q = vec3(9.6 * sin(th), -9.9 + (9.0 + v * 0.22) * cos(th), (w - 0.5) * 1.4);
    float c5 = cos(th * 2.6);
    br = 0.65 + 1.35 * c5 * c5;
    if (r.x > 0.82) {
      float ph = fract(r.y + uTime * 0.028);
      q.y += ph * 3.4;
      q.z = -r.z * 4.5;
      br = (0.65 + c5 * c5) * sin(ph * PI) * 1.25;
    }
    tn = vec4(CHAMPAGNE, 0.38);
    p = q;
    sizeMul = 1.15;
  }
}

void main() {
  float sc = clamp(uScroll, 0.0, 5.0);
  int c = int(min(floor(sc), 4.0));
  float f = sc - float(c);
  float stg = aRand.w * 0.32;
  float lt = smoothstep(stg, stg + 0.68, f);

  vec3 pA, pB;
  vec4 tA, tB;
  float bA, bB, sA, sB;
  form(c, aGrid, aRand.xyz, pA, tA, bA, sA);
  form(c + 1, aGrid, aRand.xyz, pB, tB, bB, sB);

  vec3 pos = mix(pA, pB, lt);
  float mid = sin(lt * PI);
  pos += curl(pos * 0.75, uTime * 0.25 + aRand.w) * mid * (0.95 + 2.0 * min(abs(uVel), 1.5));

  // Responsive click-drag 3D orbit tilt (relaxes smoothly when released)
  pos.xz = rot(uDrag.x * 1.18) * pos.xz;
  pos.yz = rot(uDrag.y * 0.95) * pos.yz;

  // Interactive cursor wake
  vec2 ptrWorld = vec2(uMouse.x * 0.56 * uAspect * 5.4, uMouse.y * 1.85);
  float dist = length(pos.xy - ptrWorld);
  float wake = exp(-dist * dist * 0.85);
  pos.z += wake * 0.55;
  pos.xy += uMouseVel * wake * 1.05;

  float camZ = 5.4;
  float dz = max(camZ - pos.z, 0.85);
  gl_Position = vec4(pos.x / (0.54 * uAspect), pos.y / 0.54, 0.0, dz);

  float depthFade = clamp(1.0 - abs(dz - 5.4) * 0.14, 0.34, 1.0);
  float sMul = mix(sA, sB, lt);
  float s0 = mix(1.50, 2.55, aRand.z) * sMul * uDpr * depthFade;
  gl_PointSize = clamp(s0 + wake * 2.0 * uDpr, 1.4, 4.6 * uDpr);

  vec3 baseCol = mix(mix(PLATINUM, DEEP_SLATE, abs(aGrid.y) * 0.58), CHAMPAGNE, 0.22 * (0.5 + 0.5 * sin(aGrid.x * 2.2 - uTime * 0.4)));
  float ta = mix(tA.a, tB.a, lt);
  vec3 trgb = (tA.rgb * tA.a * (1.0 - lt) + tB.rgb * tB.a * lt) / max(ta, 1e-4);
  vec3 col = mix(baseCol, trgb, ta);
  col += wake * vec3(0.24, 0.19, 0.09);

  // Twinkling emerald/champagne accent micro-sparks
  float idxSeed = (aGrid.x + 2.0) * 100.0 + (aGrid.y + 2.0) * 37.0;
  float sp = step(0.994, h(idxSeed));
  float tw = 0.5 + 0.5 * sin(uTime * 2.2 + idxSeed);
  col = mix(col, EMERALD, sp * tw * 0.65);

  float br = mix(bA, bB, lt) + wake * 0.65 + sp * tw * 0.85;
  float edgeX = smoothstep(1.0, 0.94, abs(aGrid.x));
  float edgeY = smoothstep(1.0, 0.18, abs(aGrid.y));
  // Feather top/bottom ribbon edges gently while keeping full-width span
  float feather = mix(mix(edgeX * edgeY, 1.0, min(sc, 1.0)), 1.0, 0.20);
  float shimmer = 0.86 + 0.14 * sin(aGrid.x * 4.5 - uTime * 1.3 + aRand.w * 4.0);

  vAlpha = clamp(feather * depthFade * 0.52 * br * shimmer * uIntensity, 0.0, 0.84);
  vCol = col;
  vGlow = br * 0.35 + wake * 0.45;
}`

const FS = `#version 300 es
precision highp float;
in vec3 vCol;
in float vAlpha;
in float vGlow;
out vec4 o;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = dot(c, c);
  if (d > 1.0) discard;
  float soft = exp(-d * (2.1 - clamp(vGlow, 0.0, 1.0) * 0.55));
  o = vec4(vCol, vAlpha * soft);
}`

function initSilkWave(canvas, intensityRef, fixedStage) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return undefined

  const shaders = []
  const buffers = []
  const program = gl.createProgram()
  const vao = gl.createVertexArray()

  const release = () => {
    buffers.forEach(b => gl.deleteBuffer(b))
    gl.deleteVertexArray(vao)
    gl.deleteProgram(program)
    shaders.forEach(s => gl.deleteShader(s))
  }

  try {
    if (!program || !vao) throw new Error('WebGL allocation failed')
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, FS],
    ]) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('Shader allocation failed')
      shaders.push(shader)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error('Shader compile failed')
      }
      gl.attachShader(program, shader)
    }
    gl.bindAttribLocation(program, 0, 'aGrid')
    gl.bindAttribLocation(program, 1, 'aRand')
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Program link failed')
    gl.useProgram(program)
    gl.bindVertexArray(vao)

    const grid = new Float32Array(N * 2)
    const rand = new Float32Array(N * 4)
    let ptr = 0
    let seed = 0x43524544
    const rnd = () => {
      seed |= 0
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }

    for (let row = 0; row < ROWS; row += 1) {
      const v = (row / (ROWS - 1)) * 2 - 1
      for (let col = 0; col < COLS; col += 1) {
        const u = (col / (COLS - 1)) * 2 - 1
        grid[ptr * 2] = u
        grid[ptr * 2 + 1] = v
        rand[ptr * 4] = rnd()
        rand[ptr * 4 + 1] = rnd()
        rand[ptr * 4 + 2] = rnd()
        rand[ptr * 4 + 3] = rnd()
        ptr += 1
      }
    }

    const bindAttr = (data, loc, size) => {
      const b = gl.createBuffer()
      if (!b) throw new Error('Buffer failed')
      buffers.push(b)
      gl.bindBuffer(gl.ARRAY_BUFFER, b)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0)
    }
    bindAttr(grid, 0, 2)
    bindAttr(rand, 1, 4)
  } catch {
    release()
    return undefined
  }

  const uniformNames = [
    'uTime',
    'uScroll',
    'uVel',
    'uAspect',
    'uDpr',
    'uIntensity',
    'uMouse',
    'uMouseVel',
    'uDrag',
  ]
  const U = Object.fromEntries(uniformNames.map(n => [n, gl.getUniformLocation(program, n)]))

  gl.disable(gl.DEPTH_TEST)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
  gl.clearColor(6 / 255, 6 / 255, 9 / 255, 1)

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reduced = motion.matches
  let stopped = false
  let dpr = 1
  let width = 1
  let height = 1
  let raf = 0
  let timer = 0
  let resizePending = false
  let time = 0
  let scrollTarget = fixedStage ?? 0
  let scrollSmooth = scrollTarget
  let prevScroll = scrollSmooth
  let vel = 0
  let mouseTarget = [0, 0]
  let mouse = [0, 0]
  let mouseVel = [0, 0]
  let dragging = false
  let dragStart = [0, 0]
  let dragBase = [0, 0]
  let dragTarget = [0, 0]
  let drag = [0, 0]
  let last = performance.now()

  function resize() {
    resizePending = false
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    width = Math.max(1, window.innerWidth)
    height = Math.max(1, window.innerHeight)
    const w = Math.round(width * dpr)
    const h = Math.round(height * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, w, h)
  }

  function readScroll() {
    if (typeof fixedStage === 'number') {
      scrollTarget = fixedStage
      return
    }
    const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    scrollTarget = Math.max(0, Math.min(5.0, (window.scrollY / maxY) * 5.0))
  }

  function draw(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
    last = now

    if (!reduced) {
      time += dt
      const kScroll = 1 - Math.pow(1 - 0.065, dt * 60)
      scrollSmooth += (scrollTarget - scrollSmooth) * kScroll
      const rawV = (scrollSmooth - prevScroll) / Math.max(dt, 1e-3)
      prevScroll = scrollSmooth
      vel += (rawV - vel) * 0.15

      const kMouse = 1 - Math.pow(1 - 0.1, dt * 60)
      const nextMouse = [
        mouse[0] + (mouseTarget[0] - mouse[0]) * kMouse,
        mouse[1] + (mouseTarget[1] - mouse[1]) * kMouse,
      ]
      mouseVel = nextMouse.map((val, i) =>
        Math.max(-0.5, Math.min(0.5, ((val - mouse[i]) / Math.max(dt, 1e-3)) * 0.015)),
      )
      mouse = nextMouse

      if (!dragging) {
        dragTarget = [dragTarget[0] * 0.985, dragTarget[1] * 0.985]
      }
      const kDrag = 1 - Math.pow(1 - 0.12, dt * 60)
      drag = [
        drag[0] + (dragTarget[0] - drag[0]) * kDrag,
        drag[1] + (dragTarget[1] - drag[1]) * kDrag,
      ]
    }

    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(U.uTime, time)
    gl.uniform1f(U.uScroll, scrollSmooth)
    gl.uniform1f(U.uVel, Math.max(-3.0, Math.min(3.0, vel)))
    gl.uniform1f(U.uAspect, width / height)
    gl.uniform1f(U.uDpr, dpr)
    gl.uniform1f(U.uIntensity, intensityRef.current)
    gl.uniform2f(U.uMouse, mouse[0], mouse[1])
    gl.uniform2f(U.uMouseVel, mouseVel[0], mouseVel[1])
    gl.uniform2f(U.uDrag, drag[0], drag[1])
    gl.drawArrays(gl.POINTS, 0, N)
  }

  function frame(now) {
    raf = 0
    if (stopped || document.hidden) return
    if (resizePending) resize()
    draw(now)
    if (!reduced) raf = requestAnimationFrame(frame)
  }

  function schedule() {
    if (stopped || document.hidden) return
    if (reduced) {
      if (!timer) {
        timer = window.setTimeout(() => {
          timer = 0
          frame(performance.now())
        }, 60)
      }
    } else if (!raf) {
      raf = requestAnimationFrame(frame)
    }
  }

  function onScroll() {
    readScroll()
    schedule()
  }

  function onResize() {
    resizePending = true
    schedule()
  }

  function onPointerDown(e) {
    const tag = e.target?.tagName
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') {
      return
    }
    dragging = true
    dragStart = [e.clientX, e.clientY]
    dragBase = [...dragTarget]
  }

  function onPointerMove(e) {
    if (reduced) return
    mouseTarget = [(e.clientX / width) * 2 - 1, -((e.clientY / height) * 2 - 1)]
    if (dragging) {
      const dx = (e.clientX - dragStart[0]) / Math.max(220, width * 0.5)
      const dy = (e.clientY - dragStart[1]) / Math.max(220, height * 0.5)
      dragTarget = [
        Math.max(-0.85, Math.min(0.85, dragBase[0] + dx)),
        Math.max(-0.65, Math.min(0.65, dragBase[1] + dy)),
      ]
    }
  }

  function onPointerUp() {
    dragging = false
  }

  function pause() {
    cancelAnimationFrame(raf)
    raf = 0
    window.clearTimeout(timer)
    timer = 0
  }

  function onVisibility() {
    pause()
    last = performance.now()
    if (!document.hidden) {
      resizePending = true
      schedule()
    }
  }

  function onMotion() {
    pause()
    reduced = motion.matches
    last = performance.now()
    schedule()
  }

  function onContextLost(e) {
    e.preventDefault()
    stopped = true
    pause()
    canvas.style.visibility = 'hidden'
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize)
  window.addEventListener('pointerdown', onPointerDown, { passive: true })
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerup', onPointerUp, { passive: true })
  window.addEventListener('pointercancel', onPointerUp, { passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  motion.addEventListener('change', onMotion)
  canvas.addEventListener('webglcontextlost', onContextLost)

  resize()
  readScroll()
  if (!document.hidden) {
    if (reduced) draw(last)
    else schedule()
  }

  return () => {
    stopped = true
    pause()
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    document.removeEventListener('visibilitychange', onVisibility)
    motion.removeEventListener('change', onMotion)
    canvas.removeEventListener('webglcontextlost', onContextLost)
    release()
  }
}

export default function ParticleFieldBackdrop({ intensity = 1.0, fixedStage }) {
  const ref = useRef(null)
  const intensityRef = useRef(intensity)

  useEffect(() => {
    intensityRef.current = intensity
  }, [intensity])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return undefined
    let cancelled = false
    let cleanup
    const bootRaf = requestAnimationFrame(() => {
      if (cancelled) return
      cleanup = initSilkWave(canvas, intensityRef, fixedStage)
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(bootRaf)
      cleanup?.()
    }
  }, [fixedStage])

  return <canvas ref={ref} className="evidence-field" aria-hidden="true" />
}
