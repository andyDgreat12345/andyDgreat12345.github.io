(() => {
  const host = document.querySelector(".terminal-motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const T = window.THREE;
  if (!T) return;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({alpha:true,antialias:true});
  } catch {
    return;
  }
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34,1,.1,40);
  const device = new T.Group();
  scene.add(device);
  const material = (color,metalness=.15,roughness=.55) =>
    new T.MeshStandardMaterial({color,metalness,roughness});
  const polymer = material(0x44494f,.22,.46);
  const interior = material(0x11151a,.15,.7);
  const edge = material(0x53585e,.42,.33);
  const steel = material(0xbec8ca,.65,.28);
  const gold = material(0xe7ae50,.5,.34);
  const blue = material(0x13427a);
  const panel = new T.Group();
  device.add(panel);
  function part(geometry, surface, x,y,z, parent=device) {
    const mesh = new T.Mesh(geometry,surface);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function box(w,h,d,surface,x,y,z) {
    return part(new T.BoxGeometry(w,h,d),surface,x,y,z,panel);
  }
  function turned(profile,surface) {
    const points=profile.map(([radius,y])=>new T.Vector2(radius,y));
    return part(new T.LatheGeometry(points,112),surface,0,0,0);
  }

  // Cross-sections run up the external shell and back down the inside of the hood.
  turned([[0,-1.57],[.78,-1.57],[.86,-1.55],[.89,-1.49],[.89,.24],[.88,.27],[0,.27]],polymer);
  turned([[.87,.24],[.88,.24],[.88,.29],[.87,.29]],interior);
  turned([[.88,.275],[.9,.32],[1.29,1.34],[1.29,1.37]],polymer);
  turned([[1.29,1.37],[1.28,1.38],[1.245,1.38],[1.24,1.37]],edge);
  turned([[1.24,1.37],[.835,.34],[.78,.31],[0,.31]],interior);
  turned([[.31,.31],[.31,.35],[.27,.36],[.26,.31]],edge);
  part(new T.CylinderGeometry(.25,.25,.025,48),material(0x29475a,.45,.17),0,.34,0);

  // Fine horizontal ridges catch the studio light like a printed enclosure.
  const texture=document.createElement("canvas");
  texture.width=4; texture.height=1024;
  const ink=texture.getContext("2d");
  ink.fillStyle="#858585"; ink.fillRect(0,0,4,1024);
  ink.fillStyle="#666";
  for(let y=0;y<1024;y+=5) ink.fillRect(0,y,4,1);
  polymer.bumpMap=new T.CanvasTexture(texture);
  polymer.bumpScale=.009;

  box(.91,1.65,.14,polymer,0,-.63,.813);
  box(.335,.44,.06,interior,0,-.105,.916);
  box(.155,.145,.036,steel,0,-.12,.963);
  box(.088,.08,.012,interior,0,-.12,.984);
  box(.74,.65,.052,blue,0,-.695,.94);
  box(.67,.436,.08,interior,0,-.684,1.008);
  box(.15,.088,.018,gold,0,-.954,.98);
  function fastener(x,y,z) {
    const screw=part(new T.CylinderGeometry(.033,.033,.024,20),steel,x,y,z,panel);
    screw.rotation.x=Math.PI/2;
    box(.042,.008,.006,interior,x,y,z+.013);
  }
  for(const x of [-.303,.303]) {
    fastener(x,-.431,.985);
    fastener(x,-.957,.985);
  }
  fastener(0,.043,.956);
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*.068;
    box(.027,.125,.03,gold,x,-.353,.971);
    box(.05,.037,.02,steel,x,-.415,.998);
  }
  for(const x of [-.122,.122]) {
    for(let y=0;y<4;y++) box(.033,.017,.02,gold,x,-.225+y*.066,.958);
  }

  const display=document.createElement("canvas");
  display.width=512; display.height=290;
  const screen=display.getContext("2d");
  screen.fillStyle="#02121e"; screen.fillRect(0,0,512,290);
  screen.fillStyle="#76fdff"; screen.font="bold 102px monospace";
  screen.fillText("0.34 lx",38,145);
  for(let i=0;i<10;i++) screen.fillRect(45+i*42,233-i*5,30,12+i*5);
  const face=new T.CanvasTexture(display);
  face.colorSpace=T.SRGBColorSpace;
  part(new T.PlaneGeometry(.62,.36),new T.MeshBasicMaterial({map:face}),0,-.684,1.05,panel);

  scene.add(new T.HemisphereLight(0xd7efff,0x483f48,1.2));
  function light(color, strength, x,y,z) {
    const source=new T.DirectionalLight(color,strength);
    source.position.set(x,y,z);
    scene.add(source);
  }
  light(0xf5faff,2.8,3,5,4);
  light(0xb2cce8,1.25,-2,1,4);
  light(0x36e9ff,3.2,4,1,-3);
  light(0xffab64,2.1,-4,0,-2);
  const glow=new T.PointLight(0x3beaff,.085,1.3);
  glow.position.set(0,-.68,1.2);
  panel.add(glow);

  const view=renderer.domElement;
  view.tabIndex=0;
  view.setAttribute("role","slider");
  view.setAttribute("aria-label","Rotate prototype. Drag horizontally or use arrow keys. Home resets.");
  view.setAttribute("aria-valuemin","-180");
  view.setAttribute("aria-valuemax","180");
  host.append(view);
  const clamp = T.MathUtils.clamp;
  const restPitch = .34;
  let angle = 0, hover = 0, pitch = restPitch, reveal = 1;
  let yaw = .42, tilt = restPitch, entry = 1;
  let drag = null, frame = null, previousTime = 0, visible = false;

  function request() {
    if (visible && frame === null) frame = requestAnimationFrame(render);
  }

  function render(now) {
    frame = null;
    if (!visible) return;
    // Exponential damping keeps the same response across different refresh rates.
    const seconds = Math.min((now - previousTime) / 1000, .04);
    previousTime = now;
    const blend = reduced.matches ? 1 : 1 - Math.exp(-seconds * (drag ? 24 : 10));
    const targetYaw = .42 + angle + hover;
    yaw += (targetYaw - yaw) * blend;
    tilt += (pitch - tilt) * blend;
    entry += (reveal - entry) * blend;
    device.rotation.set(tilt + .1 * (1 - entry), yaw - .55 * (1 - entry), .08 * entry, "YXZ");
    camera.position.z = 9.25 - 1.56 * entry;
    renderer.render(scene, camera);
    const remaining = Math.abs(targetYaw - yaw) + Math.abs(pitch - tilt) + Math.abs(reveal - entry);
    if (remaining > .0005) request();
  }

  function scroll() {
    const box = host.parentElement.getBoundingClientRect();
    visible = box.bottom > 0 && box.top < innerHeight;
    const progress = clamp((innerHeight * .97 - box.top) / (innerHeight * .48), 0, 1);
    reveal = reduced.matches ? 1 : progress * progress * (3 - 2 * progress);
    if (!visible) entry = reveal;
    request();
  }

  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    scroll();
  }

  function rotate(value) {
    angle = clamp(value, -Math.PI, Math.PI);
    view.setAttribute("aria-valuenow", Math.round(angle * 180 / Math.PI));
    request();
  }

  view.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    // Begin at the visible orientation, including the current hover offset.
    hover = 0;
    rotate(yaw - .42);
    drag = {id:event.pointerId, x:event.clientX, angle};
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener("pointermove", event => {
    if (drag) {
      if (drag.id === event.pointerId) rotate(drag.angle + (event.clientX - drag.x) * 4.4 / view.clientWidth);
      return;
    }
    if (reduced.matches || event.pointerType !== "mouse") return;
    const box = view.getBoundingClientRect();
    hover = ((event.clientX - box.left) / box.width - .5) * .46;
    pitch = restPitch + ((event.clientY - box.top) / box.height - .5) * .2;
    request();
  });
  function settle() {
    hover = 0;
    pitch = restPitch;
    request();
  }
  view.addEventListener("lostpointercapture", () => {
    drag = null;
    settle();
  });
  view.addEventListener("pointerleave", () => {
    if (!drag) settle();
  });

  view.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
    event.preventDefault();
    if(event.key==="Home") rotate(0);
    else if(event.key==="End") rotate(Math.PI);
    else rotate(angle+(event.key==="ArrowRight"?1:-1)*Math.PI/12);
  });
  reduced.addEventListener("change",()=>{settle();scroll()});
  window.addEventListener("scroll",scroll,{passive:true});
  new ResizeObserver(resize).observe(host);
  rotate(0);
  resize();
  host.classList.add("interactive");
  host.nextElementSibling.textContent="Drag to rotate";
})();
