/** Small, demand-rendered sculpture. No animation loop, textures, or third-party runtime. */
export function createStudioScene(canvas: HTMLCanvasElement, host: HTMLElement, onReady: (ready: boolean) => void): () => void {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return () => {};
  const vertex = `
    attribute vec3 position;
    attribute vec3 normal;
    uniform vec2 tilt;
    uniform vec3 offset;
    uniform vec3 scale;
    uniform float aspect;
    varying vec3 n;
    varying vec3 p;
    void main() {
      float cx = cos(tilt.x), sx = sin(tilt.x), cy = cos(tilt.y), sy = sin(tilt.y);
      mat3 rx = mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);
      mat3 ry = mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
      n = ry * rx * normal;
      p = ry * rx * (position * scale) + offset;
      float z = 5.0 - p.z;
      gl_Position = vec4(p.x * 2.5 / aspect, p.y * 2.5, (z - 1.0) * .2, z);
    }`;
  const fragment = `
    precision mediump float;
    varying vec3 n;
    varying vec3 p;
    uniform vec3 color;
    void main() {
      vec3 normal = normalize(n);
      vec3 light = normalize(vec3(-.5,1.,1.5));
      float diffuse = max(dot(normal,light),0.);
      float rim = pow(1.0-abs(normal.z),2.);
      float spec = pow(max(dot(reflect(-light,normal),vec3(0.,0.,1.)),0.),36.);
      gl_FragColor = vec4(color * (.46 + .54*diffuse) + vec3(.55,.66,.8)*rim*.28 + vec3(spec*.65),1.);
    }`;
  const shaders: WebGLShader[] = [];
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Graphics unavailable');
    shaders.push(shader);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('Graphics unavailable');
    return shader;
  };
  const program = gl.createProgram();
  if (!program) return () => {};
  try {
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Graphics unavailable');
  } catch {
    shaders.forEach(shader => gl.deleteShader(shader)); gl.deleteProgram(program);
    return () => {};
  }
  const positions: number[] = [], normals: number[] = [];
  // A smooth chrome loop, with real surface normals and specular lighting.
  const sample = (u: number, v: number) => {
    const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v);
    return { p: [(1 + .085 * cv) * cu, (1 + .085 * cv) * su, .085 * sv], n: [cv * cu, cv * su, sv] };
  };
  for (let i = 0; i < 72; i++) for (let j = 0; j < 12; j++) {
    const a = sample(i / 72 * Math.PI * 2, j / 12 * Math.PI * 2);
    const b = sample((i + 1) / 72 * Math.PI * 2, j / 12 * Math.PI * 2);
    const c = sample((i + 1) / 72 * Math.PI * 2, (j + 1) / 12 * Math.PI * 2);
    const d = sample(i / 72 * Math.PI * 2, (j + 1) / 12 * Math.PI * 2);
    for (const point of [a,b,c,a,c,d]) { positions.push(...point.p); normals.push(...point.n); }
  }
  const ringCount = positions.length / 3;
  // A low cylindrical plinth beneath the photograph composition.
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * Math.PI * 2, b = (i + 1) / 72 * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    positions.push(0,.1,0, ca,.1,sa, cb,.1,sb);
    normals.push(0,1,0, 0,1,0, 0,1,0);
    positions.push(ca,.1,sa, ca,-.1,sa, cb,-.1,sb, ca,.1,sa, cb,-.1,sb, cb,.1,sb);
    normals.push(ca,0,sa, ca,0,sa, cb,0,sb, ca,0,sa, cb,0,sb, cb,0,sb);
  }
  const buffers: WebGLBuffer[] = [];
  gl.useProgram(program);
  for (const [name, data] of [['position', positions], ['normal', normals]] as const) {
    const buffer = gl.createBuffer();
    if (!buffer) { buffers.forEach(b => gl.deleteBuffer(b)); shaders.forEach(s => gl.deleteShader(s)); gl.deleteProgram(program); return () => {}; }
    buffers.push(buffer); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
  }
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = { tilt: uniform('tilt'), offset: uniform('offset'), scale: uniform('scale'), aspect: uniform('aspect'), color: uniform('color') };
  gl.enable(gl.DEPTH_TEST);
  let frame = 0, visible = true, lost = false, disposed = false;
  let x = 0, y = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const draw = () => {
    frame = 0;
    if (disposed || lost || !visible || document.hidden) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(u.aspect, rect.width / rect.height);
    gl.uniform2f(u.tilt, .35 + y, -.32 + x);
    gl.uniform3f(u.offset, .3,.15,-.6); gl.uniform3f(u.scale, 1.1,1.25,1);
    gl.uniform3f(u.color, .65,.77,.9); gl.drawArrays(gl.TRIANGLES, 0, ringCount);
    gl.uniform2f(u.tilt, .28 + y * .2, x * .2);
    gl.uniform3f(u.offset, 0,-1.38,0); gl.uniform3f(u.scale, 1.25,.65,.8);
    gl.uniform3f(u.color, .22,.3,.43); gl.drawArrays(gl.TRIANGLES, ringCount, positions.length / 3 - ringCount);
    onReady(true);
  };
  const request = () => { if (!frame && !disposed) frame = requestAnimationFrame(draw); };
  const pointer = (event: PointerEvent) => {
    if (reduce.matches || !finePointer.matches || event.pointerType !== 'mouse') return;
    const rect = host.getBoundingClientRect();
    x = ((event.clientX - rect.left) / rect.width - .5) * .15;
    y = ((event.clientY - rect.top) / rect.height - .5) * .1;
    request();
  };
  const reset = () => { x = 0; y = 0; request(); };
  const contextLost = (event: Event) => { event.preventDefault(); lost = true; onReady(false); };
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) request(); });
  const resize = new ResizeObserver(request);
  observer.observe(host); resize.observe(host);
  host.addEventListener('pointermove', pointer); host.addEventListener('pointerleave', reset);
  canvas.addEventListener('webglcontextlost', contextLost);
  document.addEventListener('visibilitychange', request); reduce.addEventListener('change', reset);
  request();
  return () => {
    disposed = true; cancelAnimationFrame(frame); observer.disconnect(); resize.disconnect();
    host.removeEventListener('pointermove', pointer); host.removeEventListener('pointerleave', reset);
    document.removeEventListener('visibilitychange', request); reduce.removeEventListener('change', reset);
    canvas.removeEventListener('webglcontextlost', contextLost);
    buffers.forEach(buffer => gl.deleteBuffer(buffer)); shaders.forEach(shader => gl.deleteShader(shader)); gl.deleteProgram(program);
  };
}
