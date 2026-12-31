const get = selector => document.querySelector(selector);

function setGreeting(recipient) {
  get('#recipient').textContent = recipient ? recipient + ',' : '';
  get('#salute').textContent = recipient ? recipient + ', с праздником!' : 'С праздником!';
}

async function readLink() {
  const params = new URLSearchParams(location.hash.slice(1));
  const code = params.get('card');
  if (!code) {
    setGreeting((params.get('to') || '').slice(0, 60).trim());
    return;
  }
  const link = location.hash;
  setGreeting('');
  try {
    if (!/^[a-f0-9]{32}$/.test(code)) throw new Error();
    const response = await fetch('cards/' + code + '.json');
    if (!response.ok) throw new Error();
    const card = await response.json();
    if (location.hash === link) setGreeting(card.recipient);
  } catch {
    if (location.hash === link) get('#recipient').textContent = 'Не удалось загрузить открытку. Обновите страницу.';
  }
}

readLink();
window.addEventListener('hashchange', readLink);
get('.close').onclick = () => get('#letter').close();
get('#letter').onclick = event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
};

const canvas = get('canvas');
const ctx = canvas.getContext('2d');
const scene = get('.night');
const gift = get('.gift');
const motion = get('#motion');
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
const flakes = Array.from({length:145}, () => ({
  x:Math.random(), y:Math.random(), size:0.4 + Math.random() ** 3 * 2.4
}));

const sky = document.createElement('canvas');
const glow = sky.getContext('2d');
const main = get('main');
const portrait = matchMedia('(orientation:portrait)');
const aurora = new Image();
const light = document.createElement('canvas');
light.width = 480;
light.height = 1;
const beams = light.getContext('2d');
const row = beams.createImageData(light.width,1);
let exposure;
let skyHeight;

function resizeSky() {
  const style = getComputedStyle(main);
  villageHeight = portrait.matches ? parseFloat(style.backgroundSize.split(' ')[1]) : canvas.height;
  const bottom = portrait.matches ? parseFloat(style.backgroundPositionY.match(/([\d.]+)px/)?.[1]) || 0 : 0;
  villageTop = canvas.height - bottom - villageHeight;
  const horizon = villageTop + villageHeight * .37;
  skyHeight = Math.round(horizon);
  sky.width = Math.min(1400,canvas.width);
  sky.height = Math.round(skyHeight * sky.width / canvas.width);
  exposure = glow.createLinearGradient(0,0,0,sky.height);
  exposure.addColorStop(0,'#0009');
  exposure.addColorStop(.25,'#0002');
  exposure.addColorStop(.68,'#0000');
  exposure.addColorStop(.97,'#000');
  exposure.addColorStop(1,'#000');
}

// Project a winding sheet of light. Overlapping folds concentrate the rays.
const sheet = document.createElement('canvas');
sheet.width = 300;
sheet.height = 96;
const rays = sheet.getContext('2d');
const beam = rays.createLinearGradient(0,0,0,-1);
beam.addColorStop(0,'#52ffae00');
beam.addColorStop(.09,'#63ffb8bd');
beam.addColorStop(.34,'#36fdae77');
beam.addColorStop(.75,'#9384ff30');
beam.addColorStop(1,'#9284ff00');

function drawFolds(t) {
  rays.clearRect(0,0,sheet.width,sheet.height);
  rays.save();
  rays.globalCompositeOperation = 'lighter';
  rays.fillStyle = beam;
  for (let side = 0; side < 2; side++) {
    const phase = t + side*4;
    for (let i=0; i<360; i++) {
      const u = i/360;
      const bend = 10*u + .85*Math.sin(phase+u*3);
      const angle = bend + .44*Math.sin(2.5*bend+phase);
      const x = .11 + .29*u + .037*Math.cos(angle) + .064*Math.sin(phase + 2*u);
      const y = .68 - .36*u + .095*Math.sin(angle) + .038*Math.cos(17*u-phase) + .06*Math.sin(phase*.8+5*u);
      const length = .51 + .19*Math.sin(bend+phase*.6) + .05*Math.sin(108*u-t);
      const power = .045 + .018*Math.cos(61*u+phase) + .013*Math.cos(165*u-phase);
      rays.globalAlpha = power*Math.sin(Math.PI*u);
      rays.setTransform(1,0,(side ? -.07 : .07)*sheet.width*length,sheet.height*length,
        (side ? 1-x : x)*sheet.width,y*sheet.height);
      rays.fillRect(0,-1,sheet.width*.0045,1);
    }
  }
  rays.restore();
  glow.save();
  glow.globalCompositeOperation = "lighter";
  glow.drawImage(sheet,0,0,sky.width,sky.height);
  glow.restore();
}

function drawAurora(seconds) {
  if (!aurora.naturalWidth || !exposure) return;
  const {width,height} = sky;
  const t = seconds * .13;
  // Keep the entire sky covered as the distant curtain drifts past the peaks.
  const driftX = .082*Math.sin(t) + .016*Math.sin(.63*t);
  const driftY = .042*Math.sin(.81*t) + .019*Math.sin(1.47*t);
  // Vary the light along the curtain at three scales, from broad folds to individual rays.
  for (let x=0; x<light.width; x++) {
    const u = x/light.width;
    const drift = u + .018*Math.sin(13*u+t) + .008*Math.cos(21*u-t*.7);
    const fold = 22*drift + 1.8*Math.sin(t*.72+u*5);
    const ray = drift*107 - 1.9*t + 1.5*Math.sin(fold);
    const energy = .74 + .24*Math.cos(fold) + .12*Math.sin(ray) + .07*Math.sin(ray*2.7+t);
    const center = 1 - .68*Math.exp(-Math.pow((u-.5)/.15,2));
    const edge = Math.min(1,Math.min(u,1-u)*7);
    const intensity = 255*energy*center*edge;
    const index = x*4;
    row.data[index] = intensity*.88;
    row.data[index+1] = intensity;
    row.data[index+2] = intensity*1.17;
    row.data[index+3] = 255;
  }
  beams.putImageData(row,0,0);
  glow.save();
  glow.drawImage(aurora,(driftX-.105)*width,(driftY-.07)*height,width*1.21,height*1.14);
  drawFolds(t);
  glow.globalCompositeOperation = 'multiply';
  glow.drawImage(light,0,0,width,height);
  glow.globalCompositeOperation = 'source-over';
  glow.fillStyle = exposure;
  glow.fillRect(0,0,width,height);
  glow.restore();
  ctx.globalAlpha = 1;
  ctx.drawImage(sky,0,0,canvas.width,skyHeight);
}

aurora.onload = () => drawSnow(elapsed);
aurora.src = 'aurora.webp';

// Coordinates follow the original 1672 × 941 winter landscape.
let villageHeight, villageTop;
const treeLights = [
  [58,25],[28,59],[37,70],[54,85],[70,101],[13,233],[42,256],[75,274],[99,274],
  [14,406],[56,430],[94,452],[121,466],[1567,129],[1597,124],[1613,114],[1635,95],
  [1595,247],[1632,230],[1645,222],[1668,201],[1557,363],[1583,361],[1604,353],
  [1632,341],[1655,323],[1565,507],[1588,500],[1615,490],[1660,470]
];
const windows = [[194,459],[226,456],[293,453],[350,362],[397,460]];
const cabins = [[1216,453],[1233,455],[1298,426],[1322,425],[1385,420],[1405,420],[1382,449],[1405,449]];
const bulbs = [];
function stringLights(x1,y1,x2,y2,count,sag) {
  for (let i=0; i<count; i++) {
    const u = i/count;
    bulbs.push([x1+(x2-x1)*u, y1+(y2-y1)*u + sag*Math.sin(Math.PI*u)]);
  }
}
stringLights(174,422,251,413,7,5);
stringLights(251,413,362,288,13,7);
stringLights(362,288,465,436,15,7);
stringLights(318,388,397,394,8,7);

function softLight(color) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  const brush = sprite.getContext('2d');
  const halo = brush.createRadialGradient(48,48,0,48,48,48);
  halo.addColorStop(0,color);
  halo.addColorStop(.24,color+'92');
  halo.addColorStop(.58,color+'35');
  halo.addColorStop(1,color+'00');
  brush.fillStyle = halo;
  brush.fillRect(0,0,96,96);
  return sprite;
}

const amber = softLight('#ff8c25');
const flame = softLight('#ffdf72');
const mist = softLight('#c7daf9');
const garland = [flame,softLight('#ff4731'),flame,softLight('#59f7cd')];
function shine(sprite,x,y,rx,ry,power) {
  ctx.globalAlpha = power;
  ctx.drawImage(sprite,x-rx,y-ry,rx*2,ry*2);
}

function lantern(x,y,t) {
  const flicker = .66 + .14*Math.sin(5.3*t) + .13*Math.sin(9*t+Math.sin(4*t)) + .065*Math.sin(17*t);
  shine(amber,x,y,152,145,flicker*.82);
  shine(amber,x,y+72,200,40,flicker*.58);
  shine(flame,x+3*Math.sin(t*7),y-6,32,55*flicker,flicker);
}

function drawVillage(t) {
  ctx.save();
  ctx.translate(0,villageTop);
  ctx.scale(canvas.width/1672,villageHeight/941);
  ctx.globalCompositeOperation = 'lighter';
  // Smoke spreads and drifts away from the chimney.
  for (let i=0; i<24; i++) {
    const age = (t/9+i/24)%1;
    const x = 234 + age*(94+22*Math.sin(t*.68-age*8));
    const radius = 13+age*62;
    shine(mist,x,255-age*182,radius,radius*.85,.08*(1-age)*Math.min(1,age*14));
  }
  lantern(115,790,t);
  lantern(1557,804,t*1.07+3);
  windows.forEach(([x,y],i) => {
    shine(amber,x,y,49,56,.31+.13*Math.sin(t*1.9+i)+.06*Math.sin(t*4.5+i));
  });
  cabins.forEach(([x,y],i) => shine(amber,x,y,15,11,.4+.28*Math.sin(t*1.4+i*3)));
  treeLights.forEach(([x,y],i) => {
    const twinkle = .5+.5*Math.sin(i*2.7+t*(1.7+i%4*.4));
    shine(flame,x,y,12+20*twinkle,12+20*twinkle,.18+.78*twinkle);
  });
  bulbs.forEach(([x,y],i) => {
    const intensity = .57+.38*Math.cos(t*2.5-i*.55);
    shine(garland[i%4],x,y,16,16,intensity);
    ctx.globalAlpha = intensity;
    ctx.fillStyle = '#fff6cb';
    ctx.beginPath();
    ctx.arc(x,y,2.7,0,Math.PI*2);
    ctx.fill();
  });
  ctx.restore();
}

function drawSnow(time) {
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawAurora(time/1000);
  if (villageHeight) drawVillage(time/1000);
  ctx.fillStyle = '#fff9e6';
  for (const flake of flakes) {
    const x = flake.x * canvas.width + 12 * Math.sin(time / 3000 + flake.y * 40);
    const y = (flake.y * canvas.height + time * flake.size * .014) % canvas.height;
    ctx.globalAlpha = .25 + flake.size * .18;
    ctx.beginPath();
    ctx.arc(x,y,flake.size,0,Math.PI * 2);
    ctx.fill();
  }
}

let elapsed = 0;
let frameId;
let last = performance.now();
function frame(now) {
  if (paused) return;
  elapsed += Math.min(60, now - last);
  last = now;
  drawSnow(elapsed);
  frameId = requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  canvas.width = scene.clientWidth;
  canvas.height = scene.clientHeight;
  resizeSky();
  drawSnow(elapsed);
}).observe(scene);

function updateMotion() {
  scene.classList.toggle('paused',paused);
  motion.textContent = paused ? '▷' : 'Ⅱ';
  motion.setAttribute('aria-label', paused ? 'Включить анимацию фона' : 'Остановить анимацию фона');
  cancelAnimationFrame(frameId);
  if (!paused) frameId = requestAnimationFrame(frame);
}
motion.onclick = () => {
  paused = !paused;
  updateMotion();
};
updateMotion();


const letter = get('#letter');
const stars = [...document.querySelectorAll('.stars span')];
const hint = get('#hint');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let taps = 0;
let shake;

const dust = get('.dust');
for (let i=0; i<36; i++) {
  const spark = document.createElement('i');
  const angle = i * 2.4;
  const radius = 52 + Math.random()*21;
  const duration = 3.2 + Math.random()*3.5;
  spark.style.setProperty('--size', (2 + Math.random()*3) + 'px');
  spark.style.setProperty('--duration', duration + 's');
  spark.style.setProperty('--delay', -Math.random()*duration + 's');
  spark.style.top = (86 + 15*Math.sin(angle)) + '%';
  for (const [step, turn] of [['start',0],['middle',.78],['end',1.56]]) {
    spark.style.setProperty('--'+step, radius*Math.cos(angle+turn) + 'cqw');
  }
  dust.append(spark);
}

function updateGift() {
  stars.forEach((star, index) => star.classList.toggle('lit', index < taps));
  const remaining = stars.length - taps;
  hint.textContent = ['Письмо для тебя!', 'Ещё один раз!', 'Ещё 2 раза', 'Ещё 3 раза', 'Ещё 4 раза', 'Нажми на подарок 5 раз'][remaining];
}

function reveal() {
  const source = get('.envelope').getBoundingClientRect();
  letter.showModal();
  if (reduced.matches) return;

  const paper = letter.querySelector('article');
  const card = paper.getBoundingClientRect();
  celebrate();
  const offset = source.top + source.height / 2 - card.top - card.height / 2;
  const from = 'translateY(' + offset + 'px) scale(' + source.width/card.width + ',' + source.height/card.height + ')';
  paper.scrollTop = 0;
  for (const [index, item] of [...paper.querySelectorAll('.seal,h2,p,em')].entries()) {
    item.animate([{opacity:0},{opacity:1}], {delay:300+index*115,duration:450,fill:'backwards'});
  }
  paper.animate([
    {transform:from,filter:'brightness(1.6)'},
    {transform:'translateY(-12px) scale(1.02)', opacity:1, offset:.8},
    {transform:'none'}
  ], {duration:820,easing:'ease-out'});
}

gift.onclick = () => {
  if (taps === stars.length) return;
  taps++;
  giftSound.tap(taps, taps === stars.length);
  updateGift();
  shake?.cancel();
  if (taps === stars.length) {
    if (reduced.matches) {
      reveal();
      return;
    }
    gift.classList.add('unwrapping');
    setTimeout(() => {
      gift.classList.add('opened');
      setTimeout(reveal, 940);
    }, 680);
  } else if (!reduced.matches) {
    shake = gift.animate([0,-1,1,-.5,0].map(step => ({
      transform:'rotate(' + step * (3 + taps) + 'deg) scale(' + (1 + Math.abs(step)*.07) + ')'
    })), {duration:300});
  }
};

letter.onclose = () => {
  cancelAnimationFrame(saluteFrame);
  taps = 0;
  gift.classList.remove('unwrapping','opened');
  for (const animation of letter.getAnimations({subtree:true})) animation.cancel();
  updateGift();
};


let saluteFrame;
function celebrate() {
  const fireworks = get('#fireworks');
  const pen = fireworks.getContext('2d');
  const width = fireworks.width = innerWidth;
  const height = fireworks.height = innerHeight;
  const colors = ['#ffd463','#51ffdb','#ff6b92','#b595ff','#ffdb70','#71ddff'];
  const sparks = [];
  colors.forEach((color,index) => {
    const centerX = width * (index % 2 ? .86 : .14);
    const levels = width < 760 ? [.09,.11,.88,.9,.08,.09] : [.24,.32,.72,.68,.18,.15];
    const centerY = height * levels[index];
    for (let i=0; i<75; i++) {
      const angle = Math.random()*Math.PI*2;
      const speed = (.28+Math.random()*.72)*Math.min(290,width*.38);
      sparks.push({
        color, centerX, centerY,
        vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
        delay:index*.32, duration:1+Math.random()*.8
      });
    }
  });
  const start = performance.now();
  function paint(now) {
    const seconds = (now-start)/1000;
    pen.clearRect(0,0,width,height);
    pen.globalCompositeOperation = 'lighter';
    for (const spark of sparks) {
      const age = seconds-spark.delay;
      if (age<0 || age>spark.duration) continue;
      const distance = 1-Math.exp(-2*age);
      const x = spark.centerX+spark.vx*distance;
      const y = spark.centerY+spark.vy*distance+65*age*age;
      pen.globalAlpha = 1-age/spark.duration;
      pen.strokeStyle = spark.color;
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(x,y);
      pen.lineTo(x-spark.vx*(1-distance)*.095,y-spark.vy*(1-distance)*.095-6*age);
      pen.stroke();
      pen.fillStyle = '#fff8d9';
      pen.fillRect(x-1,y-1,2.5,2.5);
    }
    if (seconds<3.5) saluteFrame = requestAnimationFrame(paint);
  }
  saluteFrame = requestAnimationFrame(paint);
}
