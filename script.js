
const cvs = document.getElementById('canvas');
const ctx = cvs.getContext('2d');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const applyBtn = document.getElementById('applyBtn');
const speedKmhInp = document.getElementById('speedKmh');
const nInterInp = document.getElementById('nInter');
const spacingMInp = document.getElementById('spacingM');

let running = false, lastTs = 0, simTime = 0;
let PX_PER_M = 2, nIntersections = 3, spacingM = 150;
let signals = [], offsets = [];
let mainGreenSec = 24, amberSec = 3, vertGreenSec = 30;
const roadCenterY = 260, roadHeight = 90, laneMainHeight = 14, stopLineOffset = 28;
let laneMainY;
let carsH = [], carsV = [];
const carColors = ['#60a5fa','#f87171','#fbbf24','#34d399','#c084fc','#f472b6'];
let targetSpeedKmh = Number(speedKmhInp.value);

function kmhToMps(kmh){ return kmh * 1000 / 3600; }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function rndCol(){ return carColors[Math.floor(Math.random()*carColors.length)]; }
function cycleSec() { return mainGreenSec + amberSec + vertGreenSec + amberSec; }

function setup() {
  targetSpeedKmh = Number(speedKmhInp.value);
  nIntersections = Math.max(2, Number(nInterInp.value));
  spacingM = Number(spacingMInp.value);
  PX_PER_M = clamp(Math.floor((cvs.width - 160) / ((nIntersections - 1) * spacingM + 200)), 1, 6);
  signals = [];
  for (let i=0;i<nIntersections;i++)
    signals.push({ xPx: 80 + Math.round(i * spacingM * PX_PER_M), phaseSec: 0 });
  laneMainY = roadCenterY - Math.round(laneMainHeight/2);
  carsH = [], carsV = [];
  for (let i=0;i<6;i++)
    carsH.push({ x: -40 - i*120 - Math.random()*80, y: laneMainY + 2 + (Math.random()*6 - 3), len: 36, w: 20, color: rndCol(), speedPx: 0, desiredSpeedPx: kmhToMps(targetSpeedKmh) * PX_PER_M, stopped: false });
  const verticalColumns = [ signals[0].xPx + 20, signals[Math.min(1, signals.length-1)].xPx + 20 ];
  for (let col=0; col<verticalColumns.length; col++)
    for (let j=0;j<3;j++)
      carsV.push({ x: verticalColumns[col] - 10 + (Math.random()*10 - 5), y: -100 - j*160 - Math.random()*80, w: 18, h: 36, color: rndCol(), speedPx: 0, desiredSpeedPx: (kmhToMps(30) * PX_PER_M) + Math.random()*6, stopped: false });
  recomputeOffsets();
  simTime = 0;
}

function recomputeOffsets(){
  const vPxPerSec = kmhToMps(targetSpeedKmh) * PX_PER_M, cyc = cycleSec();
  offsets = [];
  for (let i=0;i<signals.length;i++){
    const dPx = Math.max(0, signals[i].xPx - signals[0].xPx);
    const tArrival = vPxPerSec > 0 ? (dPx / vPxPerSec) : 0;
    const offset = (cyc - (tArrival % cyc)) % cyc;
    offsets.push(offset);
    signals[i].phaseSec = offset;
  }
}

function mainSignalState(globalTime, phase){
  const local = (globalTime + phase) % cycleSec();
  if (local < mainGreenSec) return 'green';
  if (local < mainGreenSec + amberSec) return 'amber';
  if (local < mainGreenSec + amberSec + vertGreenSec) return 'red';
  return 'amber2';
}
function verticalSignalState(globalTime, phase){
  const local = (globalTime + phase) % cycleSec();
  if (local < mainGreenSec + amberSec) return 'red';
  if (local < mainGreenSec + amberSec + vertGreenSec) return 'green';
  return 'amber';
}

function step(dt){
  simTime += dt;
  const desiredH = kmhToMps(targetSpeedKmh) * PX_PER_M, minStopDistPx = 20 * PX_PER_M;
  for (const car of carsH){
    car.desiredSpeedPx = desiredH;
    let nextIdx = signals.findIndex(s => s.xPx > car.x + car.len + 1);
    if (nextIdx === -1) {
      car.stopped = false; car.speedPx = car.desiredSpeedPx; car.x += car.speedPx * dt;
    } else {
      const sig = signals[nextIdx], stopX = sig.xPx - stopLineOffset, dist = stopX - (car.x + car.len);
      const state = mainSignalState(simTime, sig.phaseSec), brakingDist = Math.max(minStopDistPx, car.speedPx * 2.5 + 6);
      if ((state !== 'green') && dist <= brakingDist && dist > -5){
        if (dist <= 0) car.x = stopX - car.len - 0.5;
        car.speedPx = 0; car.stopped = true;
      } else {
        car.speedPx = car.desiredSpeedPx; car.stopped = false; car.x += car.speedPx * dt;
      }
    }
    if (car.x > cvs.width + 80) car.x = - (60 + Math.random()*200), car.stopped = false;
  }
  for (const car of carsV){
    const sigIdx = signals.findIndex(s => Math.abs(s.xPx - (car.x + car.w/2)) < 40);
    if (sigIdx === -1) {
      car.speedPx = car.desiredSpeedPx; car.y += car.speedPx * dt;
    } else {
      const sig = signals[sigIdx], stopY = roadCenterY - stopLineOffset, distY = stopY - (car.y + car.h);
      const vState = verticalSignalState(simTime, sig.phaseSec), brakingDistV = Math.max(12 * PX_PER_M, car.speedPx * 2.2);
      if ((vState !== 'green') && distY <= brakingDistV && distY > -5){
        if (distY <= 0) car.y = stopY - car.h - 0.5;
        car.speedPx = 0; car.stopped = true;
      } else {
        car.speedPx = car.desiredSpeedPx; car.stopped = false; car.y += car.speedPx * dt;
      }
    }
    if (car.y > cvs.height + 120) car.y = - (80 + Math.random()*220);
  }
}

function draw(){
  ctx.clearRect(0,0,cvs.width,cvs.height);
  ctx.fillStyle = '#3a3a40';
  ctx.fillRect(0, roadCenterY - roadHeight/2, cvs.width, roadHeight);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3; ctx.setLineDash([18,18]);
  ctx.beginPath(); ctx.moveTo(0, roadCenterY); ctx.lineTo(cvs.width, roadCenterY); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#3a3a40';
  for (const s of signals) ctx.fillRect(s.xPx - 24, 0, 48, cvs.height);
  for (let i=0;i<signals.length;i++){
    const s = signals[i];
    drawTrafficLight(s.xPx - 20, roadCenterY - roadHeight/2 - 18, mainSignalState(simTime, s.phaseSec));
    drawTrafficLight(s.xPx + 20, roadCenterY + roadHeight/2 + 18, verticalSignalState(simTime, s.phaseSec));
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  for (const s of signals){
    const stopX = s.xPx - stopLineOffset;
    ctx.beginPath();
    ctx.moveTo(stopX, roadCenterY - roadHeight/2 - 6);
    ctx.lineTo(stopX, roadCenterY + roadHeight/2 + 6);
    ctx.stroke();
  }
  for (const car of carsH){
    ctx.fillStyle = car.color;
    ctx.fillRect(car.x, car.y, car.len, car.w);
    if (car.stopped){ ctx.fillStyle = '#ff7b7b'; ctx.fillRect(car.x + 2, car.y + 2, 4, 4);}
  }
  for (const car of carsV){
    ctx.fillStyle = car.color;
    ctx.fillRect(car.x, car.y, car.w, car.h);
    if (car.stopped){ ctx.fillStyle = '#ff7b7b'; ctx.fillRect(car.x + 2, car.y + 2, 4, 4);}
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '12px Arial';
  for (let i=0;i<signals.length;i++)
    ctx.fillText(`Δ=${offsets[i].toFixed(1)}s`, signals[i].xPx - 30, roadCenterY - roadHeight/2 - 30);
}

function drawTrafficLight(x,y,state){
  ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI*2);
  ctx.fillStyle = state === 'green' ? '#34d399' : (state === 'amber' || state === 'amber2' ? '#fbbf24' : '#ef4444');
  ctx.fill();
}

function loop(ts){
  if (!running) { lastTs = 0; return; }
  if (!lastTs) lastTs = ts;
  const dt = (ts - lastTs) / 1000;
  lastTs = ts;
  step(Math.min(0.08, dt));
  draw();
  requestAnimationFrame(loop);
}

startBtn.addEventListener('click', () => { if (!running){ running = true; lastTs = 0; requestAnimationFrame(loop); } });
stopBtn.addEventListener('click', () => { running = false; });
applyBtn.addEventListener('click', () => { setup(); });

setup();