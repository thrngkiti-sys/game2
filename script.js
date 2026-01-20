/* ================== DOM ================== */
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const menuDiv = document.getElementById("menu");
const gameDiv = document.getElementById("game");

const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const highEl  = document.getElementById("high");
const playerNameEl = document.getElementById("playerName");

const menuHighScoreEl = document.getElementById("menuHighScore");
const menuHighNameEl  = document.getElementById("menuHighName");
const playerNameInput = document.getElementById("playerNameInput");
const difficultySelect = document.getElementById("difficultySelect");

/* ================== CONSTANTS ================== */
const CELL = 25;
const COLS = 20;
const ROWS = 20;

const ITEM_LIFE = 5000;     // อายุไอเทม 5 วินาที
const FREEZE_TIME = 4000;  // หยุดบอท 4 วินาที

/* ================== GLOBAL ================== */
let difficulty = "normal";
let playerName = "";

let highScore = Number(localStorage.getItem("highScore")) || 0;
let highName  = localStorage.getItem("highName") || "-";

let state = {};            // ✅ game state (ไม่ชนกับ div)
let freezeUntil = 0;
let itemTimer = null;

/* ================== MENU ================== */
function updateMenuHighScore(){
  menuHighScoreEl.innerText = highScore;
  menuHighNameEl.innerText = highName;
}

function startGame(){
  playerName = playerNameInput.value.trim() || "Player";
  playerNameEl.innerText = playerName;

  menuDiv.style.display = "none";
  gameDiv.style.display = "block";

  initGame();
}

function backToMenu(){
  gameDiv.style.display = "none";
  menuDiv.style.display = "flex";
  updateMenuHighScore();
}

/* ================== INIT ================== */
function initGame(){
  clearInterval(itemTimer);

  state = {
    player:{x:0,y:0},
    score:0,
    level:1,
    bots:[],
    obstacles:[],
    items:[]
  };

  spawnObstacles(35);
  spawnBots();
  updateUI();
  draw();

  itemTimer = setInterval(()=>{
    spawnItem();
  }, 4000);
}

/* ================== SPAWN ================== */
function spawnObstacles(n){
  state.obstacles = [];
  while(state.obstacles.length < n){
    let x = Math.floor(Math.random()*COLS);
    let y = Math.floor(Math.random()*ROWS);
    if(x===0 && y===0) continue;
    if(!state.obstacles.some(o=>o.x===x && o.y===y)){
      state.obstacles.push({x,y});
    }
  }
}

function spawnBots(){
  let base = difficulty==="easy"?2 : difficulty==="hard"?5 : 3;
  state.bots = [];
  while(state.bots.length < base + state.level){
    let x = Math.floor(Math.random()*COLS);
    let y = Math.floor(Math.random()*ROWS);
    if(state.obstacles.some(o=>o.x===x && o.y===y)) continue;
    state.bots.push({x,y});
  }
}

function spawnItem(){
  if(state.items.length >= 3) return;

  let x,y;
  do{
    x = Math.floor(Math.random()*COLS);
    y = Math.floor(Math.random()*ROWS);
  }while(
    state.obstacles.some(o=>o.x===x && o.y===y) ||
    state.bots.some(b=>b.x===x && b.y===y) ||
    (x===state.player.x && y===state.player.y)
  );

  state.items.push({
    x,y,
    type:"freeze",
    born: Date.now()
  });
}

/* ================== UI ================== */
function updateUI(){
  scoreEl.innerText = state.score;
  levelEl.innerText = state.level;
  highEl.innerText  = highScore;
}

/* ================== DRAW ================== */
function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);

  // obstacles
  ctx.fillStyle="#228B22";
  state.obstacles.forEach(o=>{
    ctx.fillRect(o.x*CELL,o.y*CELL,CELL,CELL);
  });

// 🎁 items (Emoji)
state.items.forEach(it=>{
  let t = 1 - (Date.now() - it.born) / ITEM_LIFE;
  t = Math.max(0, t);

  // พื้นหลังโปร่ง
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(it.x*CELL, it.y*CELL, CELL, CELL);

  // อิโมจิไอเทม
  ctx.font = "20px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  let emoji = "⏸️"; // ไอเทมหยุดบอท
  ctx.fillText(
    emoji,
    it.x*CELL + CELL/2,
    it.y*CELL + CELL/2
  );

  // ⏱️ แถบเวลาหมดอายุ
  ctx.fillStyle = "red";
  ctx.fillRect(
    it.x*CELL,
    it.y*CELL + CELL - 4,
    CELL * t,
    4
  );
});


  // bots
  ctx.fillStyle="red";
  state.bots.forEach(b=>{
    ctx.fillRect(b.x*CELL,b.y*CELL,CELL,CELL);
  });

  // player
  ctx.fillStyle="cyan";
  ctx.fillRect(
    state.player.x*CELL,
    state.player.y*CELL,
    CELL,CELL
  );

  updateItems();
}

/* ================== INPUT ================== */
document.addEventListener("keydown", e=>{
  let dx=0,dy=0;
  if(e.key==="ArrowUp") dy=-1;
  if(e.key==="ArrowDown") dy=1;
  if(e.key==="ArrowLeft") dx=-1;
  if(e.key==="ArrowRight") dx=1;
  if(dx||dy) move(dx,dy);
});

difficultySelect.addEventListener("change", e=>{
  difficulty = e.target.value;
  initGame();
});

/* ================== GAME LOGIC ================== */
function move(dx,dy){
  let nx = state.player.x + dx;
  let ny = state.player.y + dy;

  if(
    nx<0 || ny<0 || nx>=COLS || ny>=ROWS ||
    state.obstacles.some(o=>o.x===nx && o.y===ny)
  ){
    flash();
    return;
  }

  state.player.x = nx;
  state.player.y = ny;

  pickItem();
  catchBot();
  botTurn();
  draw();
}

function catchBot(){
  for(let i=state.bots.length-1;i>=0;i--){
    let b = state.bots[i];
    if(b.x===state.player.x && b.y===state.player.y){
      state.bots.splice(i,1);
      state.score += 10;
    }
  }

  if(state.bots.length===0){
    state.level++;
    spawnObstacles(35 + state.level*5);
    spawnBots();
  }

  updateUI();
}

function botTurn(){
  if(Date.now() < freezeUntil) return; // ⏸️ Freeze

  state.bots.forEach(bot=>{
    let dirs=[[0,-1],[0,1],[-1,0],[1,0]];
    let best=null, max=-1;

    dirs.forEach(d=>{
      let nx=bot.x+d[0], ny=bot.y+d[1];
      if(nx<0||ny<0||nx>=COLS||ny>=ROWS) return;
      if(state.obstacles.some(o=>o.x===nx && o.y===ny)) return;
      if(nx===state.player.x && ny===state.player.y) return;

      let dist = Math.abs(nx-state.player.x)+Math.abs(ny-state.player.y);
      if(dist > max){
        max = dist;
        best = {x:nx,y:ny};
      }
    });

    if(best){
      bot.x = best.x;
      bot.y = best.y;
    }
  });
}

/* ================== ITEMS ================== */
function pickItem(){
  for(let i=state.items.length-1;i>=0;i--){
    let it = state.items[i];
    if(it.x===state.player.x && it.y===state.player.y){
      if(it.type==="freeze"){
        freezeUntil = Date.now() + FREEZE_TIME;
      }
      state.items.splice(i,1);
    }
  }
}

function updateItems(){
  let now = Date.now();
  for(let i=state.items.length-1;i>=0;i--){
    if(now - state.items[i].born > ITEM_LIFE){
      state.items.splice(i,1);
    }
  }
}

/* ================== EFFECT ================== */
function flash(){
  canvas.style.filter="brightness(1.4)";
  setTimeout(()=>canvas.style.filter="brightness(1)",80);
}

/* ================== START ================== */
updateMenuHighScore();
