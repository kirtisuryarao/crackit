// Original machine coding problems in two parts. Passing part 1 opens part 2, where the task changes and the
// student goes on with their own program. Examples are written by hand; the other cases come from a fixed
// random sequence, and their answers from the solutions below.
import {jsSolve,jsStarter} from './quest-design.mjs';
export function random(seed){let s=seed;const next=n=>{s=(s*1103515245+12345)&0x7fffffff;return Math.floor(s/65536)%n;};next.pick=list=>list[next(list.length)];return next;}
export const many=(n,make)=>Array.from({length:n},(_,i)=>make(i));
const names=['asha','ben','chitra','dev','esha','farid','gita','hari'];
const clock=m=>`${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const list=[];
const add=p=>list.push(p);

add({id:'mc-badminton-score',title:'Keep the score of a badminton match',topic:'Games',level:'Easy',cls:'Match',about:'Keeps the score of a match between A and B.',setup:['target:int','cap:int'],
one:{methods:[['POINT','point',['side']]],hint:'Store two numbers and the winner. Check for a win right after you add a point.',
text:`A sports club wants its scoreboard to count for itself. The umpire only presses a button for the side that won the rally.

The first line has two whole numbers, \`target\` and \`cap\`. Every other line is a command:

- \`POINT A\` or \`POINT B\`: this side gets one point.

A side wins the game when it has at least \`target\` points and is 2 or more points ahead. It also wins as soon as it has \`cap\` points, whatever the difference.

Answer every command with the new score, A first, such as \`3-2\`. When the point wins the game, answer \`A wins 21-19\`, again with A's points first. After that, answer every command with \`OVER\`.

Limits: 2 ≤ target ≤ cap ≤ 100, and at most 1,000 commands.`,
examples:[[['3 5','POINT A','POINT B','POINT A','POINT A','POINT B'],['1-0','1-1','2-1','A wins 3-1','OVER']],[['2 3','POINT B','POINT A','POINT A','POINT B','POINT B'],['0-1','1-1','2-1','2-2','B wins 2-3']]],
more:[['2 2','POINT A','POINT B','POINT B','POINT B'],['21 30',...many(58,i=>'POINT '+'AB'[i%2]),'POINT B','POINT A'],['100 100',...many(100,()=>'POINT A')]],
random:r=>['11 15',...many(40,()=>'POINT '+r.pick(['A','B']))],
solution:class Match {
  constructor(target, cap) {
    this.target = target;
    this.cap = cap;
    this.points = {A: 0, B: 0};
    this.over = false;
  }

  point(side) {
    if (this.over) return 'OVER';
    const mine = ++this.points[side], other = this.points[side === 'A' ? 'B' : 'A'];
    const score = `${this.points.A}-${this.points.B}`;
    if (mine < this.cap && (mine < this.target || mine - other < 2)) return score;
    this.over = true;
    return `${side} wins ${score}`;
  }
}},
two:{methods:[['POINT','point',['side']],['SCORE','score',[]]],hint:'Separate what belongs to one game from what belongs to the match. A new game only resets the first group.',
text:`The club liked it. Now the board must count a whole match, and a match is the best of three games.

- When a point wins a game but not the match, answer \`A wins game 1, 21-19\` with the number of the game. The next game starts at 0-0.
- When a side wins its second game, answer \`A wins the match, 2-1\` with the games of A first. After that, answer every \`POINT\` with \`OVER\`.
- \`SCORE\` is a new command. Answer \`games 1-0, points 5-3\`, always with A first. After the match, show the games and the points of the last game.

A point that wins no game is still answered with the score of the game. The first line and the rules for winning a game stay the same.`,
examples:[[['2 3','SCORE','POINT A','POINT A','SCORE','POINT B','POINT B','POINT B','POINT B','SCORE','POINT A'],['games 0-0, points 0-0','1-0','A wins game 1, 2-0','games 1-0, points 0-0','0-1','B wins game 2, 0-2','0-1','B wins the match, 1-2','games 1-2, points 0-2','OVER']],[['2 2','POINT B','POINT A','POINT B','POINT B','POINT B'],['0-1','1-1','B wins game 1, 1-2','0-1','B wins the match, 0-2']]],
more:[['5 5',...many(30,i=>i%7===6?'SCORE':'POINT '+(i%3?'A':'B'))]],
random:r=>['5 7',...many(70,()=>r(6)?'POINT '+r.pick(['A','B']):'SCORE')],
solution:class Match {
  constructor(target, cap) {
    this.target = target;
    this.cap = cap;
    this.points = {A: 0, B: 0};
    this.games = {A: 0, B: 0};
  }

  point(side) {
    if (this.games.A === 2 || this.games.B === 2) return 'OVER';
    if (this.gameOver) this.points = {A: 0, B: 0};
    const mine = ++this.points[side], other = this.points[side === 'A' ? 'B' : 'A'];
    const score = `${this.points.A}-${this.points.B}`;
    this.gameOver = mine >= this.cap || (mine >= this.target && mine - other >= 2);
    if (!this.gameOver) return score;
    this.games[side]++;
    if (this.games[side] === 2) return `${side} wins the match, ${this.games.A}-${this.games.B}`;
    const game = this.games.A + this.games.B;
    this.gameOver = false;
    this.points = {A: 0, B: 0};
    return `${side} wins game ${game}, ${score}`;
  }

  score() {
    return `games ${this.games.A}-${this.games.B}, points ${this.points.A}-${this.points.B}`;
  }
}}});

add({id:'mc-workshop-clock',title:'Add up hours at the workshop door',topic:'Time',level:'Easy',cls:'TimeClock',about:'Adds up the working time of each person.',setup:[],
one:{methods:[['IN','arrive',['name','time']],['OUT','leave',['name','time']],['TOTAL','total',['name']]],hint:'Turn every time into minutes since midnight before you do anything else.',
text:`People at a furniture workshop press a button when they come and when they go. The owner wants to know how long each person worked.

- \`IN asha 09:00\`: Asha comes in. Answer \`OK\`, or \`ALREADY IN\` when she is inside. In that case nothing changes.
- \`OUT asha 17:30\`: Asha goes home. Answer the minutes of this visit, such as \`510\`, or \`NOT IN\` when she is not inside.
- \`TOTAL asha\`: answer the time of all her finished visits, such as \`8h 30m\`. For somebody without a finished visit, answer \`0h 0m\`.

All commands are from one day and in the order of time.

Limits: at most 1,000 commands. A name is one word in small letters. Times have the form \`HH:MM\`.`,
examples:[[['IN asha 09:00','IN ben 09:15','IN asha 09:20','OUT asha 12:00','TOTAL asha','TOTAL ben','OUT ben 12:15'],['OK','OK','ALREADY IN','180','3h 0m','0h 0m','180']],[['OUT dev 08:00','IN dev 08:05','OUT dev 08:50','IN dev 10:00','OUT dev 11:10','TOTAL dev'],['NOT IN','OK','45','OK','70','1h 55m']]],
more:[['TOTAL x','IN x 00:00','TOTAL x','OUT x 23:59','OUT x 23:59','TOTAL x']],
random:r=>{let t=0;return many(120,()=>{t+=r(11);const n=r.pick(names.slice(0,5));return r(5)?`${r.pick(['IN','OUT'])} ${n} ${clock(t)}`:'TOTAL '+n;});},
solution:class TimeClock {
  constructor() {
    this.since = new Map();
    this.worked = new Map();
  }

  minutes(time) {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  arrive(name, time) {
    if (this.since.has(name)) return 'ALREADY IN';
    this.since.set(name, this.minutes(time));
    return 'OK';
  }

  leave(name, time) {
    if (!this.since.has(name)) return 'NOT IN';
    const spent = this.minutes(time) - this.since.get(name);
    this.since.delete(name);
    this.worked.set(name, (this.worked.get(name) || 0) + spent);
    return spent;
  }

  total(name) {
    const all = this.worked.get(name) || 0;
    return `${Math.floor(all / 60)}h ${all % 60}m`;
  }
}},
two:{methods:[['IN','arrive',['name','time']],['OUT','leave',['name','time']],['TOTAL','total',['name']],['BOARD','board',[]]],hint:'Keep one day counter for the whole clock. It goes up when a time is smaller than the time before it.',
text:`The workshop now also works at night, and there are new rules for breaks.

- The commands can go over midnight, also several times. When the time of an \`IN\` or \`OUT\` is smaller than the time in the \`IN\` or \`OUT\` before it, a new day has begun. The same time again is the same moment. This also holds for commands that are refused. There are never 24 hours or more between two of these commands.
- A visit of more than 6 hours includes a break of 30 minutes that does not count. \`OUT\` answers the minutes without the break. A visit of exactly 6 hours has no break.
- \`BOARD\` is new. Answer the 3 people with the most counted minutes, such as \`asha 510, ben 300\`. Equal people come in the order of the alphabet. Leave out people with 0 minutes. When nobody is left, answer \`EMPTY\`.`,
examples:[[['BOARD','IN asha 22:00','IN ben 23:30','OUT ben 01:00','OUT asha 06:00','BOARD','TOTAL asha'],['EMPTY','OK','OK','90','450','asha 450, ben 90','7h 30m']],[['IN dev 08:00','OUT dev 14:00','IN esha 20:00','OUT esha 02:01','IN hari 02:01','OUT hari 02:01','BOARD'],['OK','360','OK','331','OK','0','dev 360, esha 331']]],
more:[['IN a 10:00','IN b 09:00','IN b 08:00','OUT a 07:00','BOARD','OUT b 07:00','BOARD'],['IN d 01:00','IN c 01:00','IN b 01:00','IN a 01:00','OUT d 02:00','OUT c 02:00','OUT b 02:00','OUT a 02:00','BOARD']],
random:r=>{let t=0;return many(140,()=>{t+=r(220);const n=r.pick(names);return r(6)?`${r.pick(['IN','OUT'])} ${n} ${clock(t)}`:r(2)?'BOARD':'TOTAL '+n;});},
solution:class TimeClock {
  constructor() {
    this.since = new Map();
    this.worked = new Map();
    this.now = 0; // minutes since the first midnight
  }

  moveTo(time) {
    const [hours, minutes] = time.split(':').map(Number);
    const today = hours * 60 + minutes, before = this.now % 1440;
    this.now += today - before + (today < before ? 1440 : 0);
  }

  arrive(name, time) {
    this.moveTo(time);
    if (this.since.has(name)) return 'ALREADY IN';
    this.since.set(name, this.now);
    return 'OK';
  }

  leave(name, time) {
    this.moveTo(time);
    if (!this.since.has(name)) return 'NOT IN';
    let spent = this.now - this.since.get(name);
    if (spent > 360) spent -= 30;
    this.since.delete(name);
    this.worked.set(name, (this.worked.get(name) || 0) + spent);
    return spent;
  }

  total(name) {
    const all = this.worked.get(name) || 0;
    return `${Math.floor(all / 60)}h ${all % 60}m`;
  }

  board() {
    const rows = [...this.worked].filter(([, minutes]) => minutes > 0);
    rows.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return rows.slice(0, 3).map(row => row.join(' ')).join(', ') || 'EMPTY';
  }
}}});

add({id:'mc-music-rooms',title:'Book practice rooms at a music school',topic:'Bookings',level:'Easy',cls:'Rooms',about:'Knows when each practice room is taken.',setup:['count:int'],
one:{methods:[['BOOK','book',['room:int','start:int','end:int']],['CANCEL','cancel',['room:int','start:int']]],hint:'Two bookings clash when each one starts before the other one ends.',
text:`A music school has practice rooms with the numbers 1 to \`count\`. The first line has \`count\`. Times are whole minutes after opening.

- \`BOOK 2 30 60\`: book room 2 from minute 30 to minute 60. Answer \`OK\`, or \`CLASH\` when the room is taken for any part of that time.
- \`CANCEL 2 30\`: remove the booking of room 2 that starts at minute 30. Answer \`OK\`, or \`NONE\` when there is no such booking.

A booking that starts at the minute when another one ends is fine. The start is always smaller than the end.

Limits: 1 ≤ count ≤ 50, times from 0 to 10,000, and at most 1,000 commands.`,
examples:[[['2','BOOK 1 30 60','BOOK 1 60 90','BOOK 1 50 70','BOOK 2 50 70','CANCEL 1 30','BOOK 1 10 60'],['OK','OK','CLASH','OK','OK','OK']],[['1','CANCEL 1 0','BOOK 1 20 40','BOOK 1 0 100','BOOK 1 25 30','CANCEL 1 25'],['NONE','OK','CLASH','CLASH','NONE']]],
more:[['1','BOOK 1 5 10','BOOK 1 5 10','CANCEL 1 5','CANCEL 1 5','BOOK 1 5 10']],
random:r=>['3',...many(150,()=>{const s=r(40)*5;return r(4)?`BOOK ${1+r(3)} ${s} ${s+5+r(8)*5}`:`CANCEL ${1+r(3)} ${s}`;})],
solution:class Rooms {
  constructor(count) {
    this.taken = Array.from({length: count + 1}, () => []);
  }

  book(room, start, end) {
    if (this.taken[room].some(other => start < other.end && other.start < end)) return 'CLASH';
    this.taken[room].push({start, end});
    return 'OK';
  }

  cancel(room, start) {
    const at = this.taken[room].findIndex(other => other.start === start);
    if (at < 0) return 'NONE';
    this.taken[room].splice(at, 1);
    return 'OK';
  }
}},
two:{methods:[['BOOK','book',['room:int','start:int','end:int']],['CANCEL','cancel',['room:int','start:int']],['ANY','any',['start:int','end:int']]],hint:'Write one small function that tells how long a room is idle before a given minute, then compare the free rooms.',
text:`Most students do not mind which room they get. The school wants the program to choose, and to leave few short gaps.

- \`ANY 30 60\`: find a room that is free from minute 30 to minute 60, book it, and answer its number. When no room is free, answer \`FULL\`.

When several rooms are free, take the room with the shortest idle time before the start. The idle time goes from the end of the last booking that ended by then to the start of the new one. A room without an earlier booking has been idle since minute 0. When rooms are equal, take the smallest number.

The other two commands stay the same.`,
examples:[[['3','BOOK 2 0 25','BOOK 3 0 10','ANY 30 60','ANY 30 60','ANY 30 60','ANY 59 61'],['OK','OK','2','3','1','FULL']],[['2','ANY 0 10','ANY 10 20','BOOK 2 30 40','ANY 40 50','CANCEL 2 30','ANY 30 40'],['1','1','OK','2','OK','1']]],
more:[['2','BOOK 1 50 60','ANY 20 30','ANY 30 50','ANY 0 100','ANY 60 61'],['1','ANY 5 9','ANY 5 9','CANCEL 1 5','ANY 5 9']],
random:r=>['4',...many(180,()=>{const s=r(60)*5,e=s+5+r(8)*5;return r(3)?`ANY ${s} ${e}`:r(2)?`BOOK ${1+r(4)} ${s} ${e}`:`CANCEL ${1+r(4)} ${s}`;})],
solution:class Rooms {
  constructor(count) {
    this.taken = Array.from({length: count + 1}, () => []);
  }

  isFree(room, start, end) {
    return !this.taken[room].some(other => start < other.end && other.start < end);
  }

  idleBefore(room, start) {
    const ends = this.taken[room].map(other => other.end).filter(end => end <= start);
    return start - Math.max(0, ...ends);
  }

  book(room, start, end) {
    if (!this.isFree(room, start, end)) return 'CLASH';
    this.taken[room].push({start, end});
    return 'OK';
  }

  cancel(room, start) {
    const at = this.taken[room].findIndex(other => other.start === start);
    if (at < 0) return 'NONE';
    this.taken[room].splice(at, 1);
    return 'OK';
  }

  any(start, end) {
    let best = 0;
    for (let room = 1; room < this.taken.length; room++)
      if (this.isFree(room, start, end) && (!best || this.idleBefore(room, start) < this.idleBefore(best, start))) best = room;
    if (!best) return 'FULL';
    this.book(best, start, end);
    return best;
  }
}}});

add({id:'mc-shop-stock',title:'Track stock and profit in a school shop',topic:'Money',level:'Medium',cls:'Shop',about:'Knows the stock of every item.',setup:[],
one:{methods:[['BUY','buy',['item','quantity:int','cost:int']],['SELL','sell',['item','quantity:int','price:int']],['STOCK','stock',['item']]],hint:'One map from the item to its quantity is enough here. Think about where the cost could go later.',
text:`A school shop sells pens and notebooks. The students who run it want to stop counting by hand.

- \`BUY pen 10 4\`: the shop buys 10 pens and pays 4 rupees for each. Answer the number of pens in stock after that.
- \`SELL pen 3 7\`: the shop sells 3 pens for 7 rupees each. Answer the money for the whole sale, such as \`21\`. When there are not enough, sell nothing and answer \`SHORT 2\` with the number in stock.
- \`STOCK pen\`: answer the number of pens in stock. It is \`0\` for an item that was never bought.

Limits: at most 1,000 commands. Quantities and prices are whole numbers from 1 to 1,000.`,
examples:[[['BUY pen 10 4','SELL pen 3 7','STOCK pen','SELL pen 8 7','SELL pen 7 5','STOCK pen'],['10','21','7','SHORT 7','35','0']],[['SELL cap 1 90','BUY cap 2 50','BUY cap 3 60','STOCK cap','STOCK bag'],['SHORT 0','2','5','5','0']]],
more:[['BUY constructor 1 1','STOCK constructor','STOCK toString','SELL toString 1 1']],
random:r=>many(150,()=>{const i=r.pick(['pen','book','cap']);return r(6)===0?'STOCK '+i:`${r.pick(['BUY','SELL'])} ${i} ${1+r(12)} ${1+r(30)}`;}),
solution:class Shop {
  constructor() {
    this.items = new Map();
  }

  buy(item, quantity, cost) {
    this.items.set(item, this.stock(item) + quantity);
    return this.stock(item);
  }

  sell(item, quantity, price) {
    if (this.stock(item) < quantity) return `SHORT ${this.stock(item)}`;
    this.items.set(item, this.stock(item) - quantity);
    return quantity * price;
  }

  stock(item) {
    return this.items.get(item) || 0;
  }
}},
two:{methods:[['BUY','buy',['item','quantity:int','cost:int']],['SELL','sell',['item','quantity:int','price:int']],['STOCK','stock',['item']],['PROFIT','profit',['item']],['RETURN','takeBack',['item','quantity:int']]],hint:'Keep the stock as a line of batches with a cost, and the sales as a pile of batches with a cost and a price. A return moves units from the top of the pile to the front of the line.',
text:`The shop earns money, but nobody knows with which item. Each unit must now remember what it cost.

- The shop always sells the units that it bought first.
- \`PROFIT pen\`: answer the profit on pens so far. For every sold unit, this is the price minus what that unit cost. It can be negative, and it is \`0\` for an unknown item. Units in stock do not count.
- \`RETURN pen 2\`: a customer brings back 2 pens. These are the 2 units that were sold last. Answer the money that goes back, which is the price that was paid for each of these units. They do not count for the profit any more, and they are the first units to be sold again. When fewer units than that are sold, change nothing and answer \`TOO MANY\`.

The other commands stay the same.`,
examples:[[['BUY pen 2 4','BUY pen 5 6','SELL pen 3 10','PROFIT pen','RETURN pen 1','PROFIT pen','STOCK pen'],['2','7','30','16','10','12','5']],[['BUY cap 1 5','BUY cap 1 9','SELL cap 1 8','SELL cap 1 20','RETURN cap 2','SELL cap 1 4','PROFIT cap','RETURN cap 2'],['1','2','8','20','28','4','-1','TOO MANY']]],
more:[['PROFIT x','RETURN x 1','BUY x 3 1','SELL x 3 2','RETURN x 3','STOCK x','PROFIT x','SELL x 3 1','PROFIT x']],
random:r=>many(220,()=>{const i=r.pick(['pen','book']),k=r(8);return k===0?'STOCK '+i:k===1?'PROFIT '+i:k===2?`RETURN ${i} ${1+r(9)}`:`${r.pick(['BUY','SELL'])} ${i} ${1+r(12)} ${1+r(30)}`;}),
solution:class Shop {
  constructor() {
    this.items = new Map();
  }

  find(item) {
    if (!this.items.has(item)) this.items.set(item, {batches: [], sold: [], profit: 0});
    return this.items.get(item);
  }

  count(batches) {
    return batches.reduce((sum, batch) => sum + batch.quantity, 0);
  }

  stock(item) {
    return this.count(this.find(item).batches);
  }

  buy(item, quantity, cost) {
    this.find(item).batches.push({quantity, cost});
    return this.stock(item);
  }

  sell(item, quantity, price) {
    const {batches, sold} = this.find(item), have = this.count(batches);
    if (have < quantity) return `SHORT ${have}`;
    for (let left = quantity; left > 0;) {
      const batch = batches[0], units = Math.min(left, batch.quantity);
      sold.push({quantity: units, cost: batch.cost, price});
      this.find(item).profit += units * (price - batch.cost);
      left -= units;
      batch.quantity -= units;
      if (!batch.quantity) batches.shift();
    }
    return quantity * price;
  }

  profit(item) {
    return this.find(item).profit;
  }

  takeBack(item, quantity) {
    const {batches, sold} = this.find(item);
    if (this.count(sold) < quantity) return 'TOO MANY';
    let money = 0;
    for (let left = quantity; left > 0;) {
      const last = sold.at(-1), units = Math.min(left, last.quantity);
      batches.unshift({quantity: units, cost: last.cost});
      this.find(item).profit -= units * (last.price - last.cost);
      money += units * last.price;
      left -= units;
      last.quantity -= units;
      if (!last.quantity) sold.pop();
    }
    return money;
  }
}}});

add({id:'mc-robot-settings',title:'Try out settings on a robot',topic:'Transactions',level:'Medium',cls:'Settings',about:'Stores one value for each setting.',setup:[],
one:{methods:[['SET','set',['key','value']],['GET','get',['key']],['UNSET','unset',['key']],['COUNT','count',['value']]],hint:'Count the values in a second map, and change both maps together.',
text:`A robot in a warehouse reads its settings from your program. Every setting has a key and a value, and both are one word.

- \`SET speed fast\`: store the value, also when the key has one already. Answer \`OK\`.
- \`GET speed\`: answer the value, or \`NONE\`.
- \`UNSET speed\`: remove the key. Answer \`OK\`, or \`NONE\` when there is no such key.
- \`COUNT fast\`: answer how many keys have this value now.

Limits: at most 2,000 commands. \`COUNT\` is used often, so do not look at every key each time.`,
examples:[[['SET speed fast','SET arm fast','COUNT fast','SET speed slow','GET speed','COUNT fast','UNSET arm','COUNT fast'],['OK','OK','2','OK','slow','1','OK','0']],[['GET light','UNSET light','SET light on','SET light on','COUNT on'],['NONE','NONE','OK','OK','1']]],
more:[['SET NONE NONE','GET NONE','COUNT NONE','COUNT constructor','GET constructor']],
random:r=>many(200,()=>{const k='k'+r(6),v='v'+r(3);return r.pick([`SET ${k} ${v}`,`SET ${k} ${v}`,'GET '+k,'UNSET '+k,'COUNT '+v]);}),
solution:class Settings {
  constructor() {
    this.values = new Map();
    this.counts = new Map();
  }

  change(key, value) {
    const old = this.values.get(key);
    if (old !== undefined) this.counts.set(old, this.counts.get(old) - 1);
    if (value === undefined) this.values.delete(key);
    else {
      this.values.set(key, value);
      this.counts.set(value, this.count(value) + 1);
    }
  }

  set(key, value) {
    this.change(key, value);
    return 'OK';
  }

  get(key) {
    return this.values.get(key) ?? 'NONE';
  }

  unset(key) {
    if (!this.values.has(key)) return 'NONE';
    this.change(key, undefined);
    return 'OK';
  }

  count(value) {
    return this.counts.get(value) || 0;
  }
}},
two:{methods:[['SET','set',['key','value']],['GET','get',['key']],['UNSET','unset',['key']],['COUNT','count',['value']],['BEGIN','begin',[]],['ROLLBACK','rollback',[]],['COMMIT','commit',[]]],hint:'For each open trial, write down the old value of every key that changes. Going back means setting these old values again, newest first.',
text:`Engineers want to try settings on the robot and go back when it behaves badly. They also start a trial inside another trial.

- \`BEGIN\`: start a trial. Answer how many trials are open now.
- \`ROLLBACK\`: end the newest open trial and take back everything that changed since it began. Answer how many trials are still open.
- \`COMMIT\`: end the newest open trial and keep its changes. They now belong to the trial around it, so a \`ROLLBACK\` of that one takes them back too. Answer how many trials are still open.

When no trial is open, \`ROLLBACK\` and \`COMMIT\` answer \`NO TRIAL\`. All other commands work the same, inside a trial and outside. There can be 1,000 open trials, so do not copy all settings for each one.`,
examples:[[['SET speed slow','BEGIN','SET speed fast','BEGIN','UNSET speed','GET speed','ROLLBACK','GET speed','ROLLBACK','GET speed','ROLLBACK'],['OK','1','OK','2','OK','NONE','1','fast','0','slow','NO TRIAL']],[['BEGIN','SET a x','BEGIN','SET b x','COMMIT','COUNT x','ROLLBACK','COUNT x','COMMIT'],['1','OK','2','OK','1','2','0','0','NO TRIAL']]],
more:[[...many(300,()=>'BEGIN'),'SET a b',...many(150,()=>'COMMIT'),'GET a','ROLLBACK','GET a'],['SET a 1','BEGIN','SET a 2','SET a 3','UNSET a','SET a 1','ROLLBACK','GET a','COUNT 1','COUNT 3']],
random:r=>many(300,()=>{const k='k'+r(6),v='v'+r(3);return r.pick([`SET ${k} ${v}`,`SET ${k} ${v}`,'GET '+k,'UNSET '+k,'COUNT '+v,'BEGIN',r(2)?'COMMIT':'ROLLBACK']);}),
solution:class Settings {
  constructor() {
    this.values = new Map();
    this.counts = new Map();
    this.trials = []; // for each open trial, a list of [key, old value]
  }

  change(key, value) {
    const old = this.values.get(key);
    if (old !== undefined) this.counts.set(old, this.counts.get(old) - 1);
    if (value === undefined) this.values.delete(key);
    else {
      this.values.set(key, value);
      this.counts.set(value, this.count(value) + 1);
    }
    return old;
  }

  set(key, value) {
    const old = this.change(key, value);
    this.trials.at(-1)?.push([key, old]);
    return 'OK';
  }

  get(key) {
    return this.values.get(key) ?? 'NONE';
  }

  unset(key) {
    if (!this.values.has(key)) return 'NONE';
    this.set(key, undefined);
    return 'OK';
  }

  count(value) {
    return this.counts.get(value) || 0;
  }

  begin() {
    return this.trials.push([]);
  }

  rollback() {
    if (!this.trials.length) return 'NO TRIAL';
    for (const [key, old] of this.trials.pop().reverse()) this.change(key, old);
    return this.trials.length;
  }

  commit() {
    if (!this.trials.length) return 'NO TRIAL';
    const steps = this.trials.pop(), around = this.trials.at(-1);
    if (around) for (const step of steps) around.push(step);
    return this.trials.length;
  }
}}});

add({id:'mc-shared-folders',title:'Measure folders on a shared drive',topic:'Trees',level:'Medium',cls:'Drive',about:'Holds folders and files in a tree.',setup:[],
one:{methods:[['ADD','add',['path','size:int']],['SIZE','size',['path']],['LIST','list',['path']]],hint:'Give every folder a map from a name to a file or another folder. One function that walks along a path serves all commands.',
text:`A studio wants to know which folders fill its shared drive. A path starts with \`/\`, and \`/\` alone is the main folder. Names have small letters, digits and dots.

- \`ADD /photos/may/a.jpg 40\`: add a file with size 40. Make the folders on the way when they are missing. Answer \`OK\`. When something with this path exists, answer \`EXISTS\`. When a part on the way is a file, answer \`NOT A FOLDER\`. In both cases change nothing.
- \`SIZE /photos\`: answer the size of the file, or of all files anywhere in the folder. Answer \`MISSING\` when the path does not exist.
- \`LIST /photos\`: answer the names directly in this folder in the order of the alphabet, with a space between them. Write a \`/\` after the name of a folder. Answer \`EMPTY\` for an empty folder, \`MISSING\` when the path does not exist, and \`NOT A FOLDER\` for a file.

Sort by the plain name, without the \`/\`, and compare characters by their code. Limits: at most 1,000 commands, and at most 10 parts in a path.`,
examples:[[['LIST /','ADD /photos/may/a.jpg 40','ADD /photos/b.jpg 5','ADD /notes 7','SIZE /photos','LIST /','LIST /photos','SIZE /'],['EMPTY','OK','OK','OK','45','notes photos/','b.jpg may/','52']],[['ADD /a/b 1','ADD /a 2','ADD /a/b 3','ADD /a/b/c 4','LIST /a/b','LIST /x','SIZE /a/b/c'],['OK','EXISTS','EXISTS','NOT A FOLDER','NOT A FOLDER','MISSING','MISSING']]],
more:[['ADD /a/b/c/d 1','ADD /a/b.x 1','ADD /a/b1 1','ADD /constructor 3','LIST /a','LIST /','SIZE /constructor','SIZE /tostring']],
random:r=>many(150,()=>{const p='/'+many(1+r(3),()=>r.pick(['a','b','c','d.x'])).join('/');return r.pick([`ADD ${p} ${1+r(50)}`,`ADD ${p} ${1+r(50)}`,'SIZE '+p,'LIST '+p,'LIST /']);}),
solution:class Drive {
  constructor() {
    this.root = {items: new Map()};
  }

  parts(path) {
    return path.split('/').filter(Boolean);
  }

  find(parts) {
    let node = this.root;
    for (const name of parts) node = node?.items?.get(name);
    return node;
  }

  add(path, size) {
    const parts = this.parts(path);
    for (let i = 1; i < parts.length; i++) {
      const above = this.find(parts.slice(0, i));
      if (above && !above.items) return 'NOT A FOLDER';
    }
    if (this.find(parts)) return 'EXISTS';
    const file = parts.pop();
    let folder = this.root;
    for (const name of parts) {
      if (!folder.items.has(name)) folder.items.set(name, {items: new Map()});
      folder = folder.items.get(name);
    }
    folder.items.set(file, {size});
    return 'OK';
  }

  measure(node) {
    if (!node.items) return node.size;
    let sum = 0;
    for (const item of node.items.values()) sum += this.measure(item);
    return sum;
  }

  size(path) {
    const node = this.find(this.parts(path));
    return node ? this.measure(node) : 'MISSING';
  }

  list(path) {
    const node = this.find(this.parts(path));
    if (!node) return 'MISSING';
    if (!node.items) return 'NOT A FOLDER';
    return [...node.items.keys()].sort().map(name => name + (node.items.get(name).items ? '/' : '')).join(' ') || 'EMPTY';
  }
}},
two:{methods:[['ADD','add',['path','size:int']],['SIZE','size',['path']],['LIST','list',['path']],['MOVE','move',['oldPath','newPath']],['REMOVE','remove',['path']]],hint:'Moving a folder only takes its entry out of one map and puts it into another. Check everything before you change anything.',
text:`People tidy up the drive now, so files and folders move and disappear.

- \`REMOVE /photos/may\`: remove a file, or a folder with everything in it. Answer the size that is free now, or \`MISSING\`.
- \`MOVE /photos/may /old/spring\`: the file or folder gets the second path as its new path. Answer \`OK\` when it worked.

Check a \`MOVE\` in this order, and answer with the first problem you find:

- \`MISSING\`: the first path does not exist.
- \`EXISTS\`: the second path exists already.
- \`INSIDE ITSELF\`: the second path is somewhere inside the first one.
- \`NO FOLDER\`: the place for the second path is not there. \`MOVE\` does not make folders.

A folder stays when its last item goes away. The path \`/\` alone is never moved or removed. The other commands stay the same.`,
examples:[[['ADD /photos/may/a.jpg 40','ADD /old/x 1','MOVE /photos/may /old/spring','LIST /photos','LIST /old','SIZE /old/spring/a.jpg','REMOVE /old','LIST /'],['OK','OK','OK','EMPTY','spring/ x','40','41','photos/']],[['ADD /a/b 5','MOVE /x /y','MOVE /a /a','MOVE /a /a/c','MOVE /a/b /z/b','MOVE /a/b /b','ADD /a 1','REMOVE /q'],['OK','MISSING','EXISTS','INSIDE ITSELF','NO FOLDER','OK','EXISTS','MISSING']]],
more:[['ADD /a/f 5','ADD /ab 2','MOVE /a /ab/x','MOVE /ab /a/ab','MOVE /a/f /a/f/g','MOVE /a /a/f','SIZE /a','REMOVE /a/ab','LIST /a']],
random:r=>many(260,()=>{const p=()=>'/'+many(1+r(3),()=>r.pick(['a','b','c','d.x'])).join('/');return r.pick([`ADD ${p()} ${1+r(50)}`,`ADD ${p()} ${1+r(50)}`,'SIZE '+p(),'LIST '+p(),'LIST /',`MOVE ${p()} ${p()}`,`MOVE ${p()} ${p()}`,r(3)?'SIZE /':'REMOVE '+p()]);}),
solution:class Drive {
  constructor() {
    this.root = {items: new Map()};
  }

  parts(path) {
    return path.split('/').filter(Boolean);
  }

  find(parts) {
    let node = this.root;
    for (const name of parts) node = node?.items?.get(name);
    return node;
  }

  add(path, size) {
    const parts = this.parts(path);
    for (let i = 1; i < parts.length; i++) {
      const above = this.find(parts.slice(0, i));
      if (above && !above.items) return 'NOT A FOLDER';
    }
    if (this.find(parts)) return 'EXISTS';
    const file = parts.pop();
    let folder = this.root;
    for (const name of parts) {
      if (!folder.items.has(name)) folder.items.set(name, {items: new Map()});
      folder = folder.items.get(name);
    }
    folder.items.set(file, {size});
    return 'OK';
  }

  measure(node) {
    if (!node.items) return node.size;
    let sum = 0;
    for (const item of node.items.values()) sum += this.measure(item);
    return sum;
  }

  size(path) {
    const node = this.find(this.parts(path));
    return node ? this.measure(node) : 'MISSING';
  }

  list(path) {
    const node = this.find(this.parts(path));
    if (!node) return 'MISSING';
    if (!node.items) return 'NOT A FOLDER';
    return [...node.items.keys()].sort().map(name => name + (node.items.get(name).items ? '/' : '')).join(' ') || 'EMPTY';
  }

  remove(path) {
    const parts = this.parts(path), node = this.find(parts);
    if (!node) return 'MISSING';
    this.find(parts.slice(0, -1)).items.delete(parts.at(-1));
    return this.measure(node);
  }

  move(from, to) {
    const old = this.parts(from), next = this.parts(to), node = this.find(old);
    if (!node) return 'MISSING';
    if (this.find(next)) return 'EXISTS';
    if (to.startsWith(from + '/')) return 'INSIDE ITSELF';
    const folder = this.find(next.slice(0, -1));
    if (!folder?.items) return 'NO FOLDER';
    this.find(old.slice(0, -1)).items.delete(old.at(-1));
    folder.items.set(next.at(-1), node);
    return 'OK';
  }
}}});

add({id:'mc-snake-board',title:'Run the rules of a snake game',topic:'Games',level:'Medium',cls:'Board',about:'Moves a snake over a board of cells.',setup:['width:int','height:int'],
one:{methods:[['FOOD','food',['x:int','y:int']],['MOVE','move',['direction']]],hint:'Keep the cells of the snake in order. Take the last cell away before you check whether the new head hits the snake.',
text:`You write the rules of a snake game. Somebody else draws it. The first line has the width and the height of the board. A cell is \`x y\`, where \`0 0\` is at the top left. The snake starts at \`0 0\` and is 1 cell long.

- \`FOOD 3 1\`: put food on this cell. Answer \`OK\`, or \`TAKEN\` when the snake or other food is there.
- \`MOVE R\`: move the head one cell up, down, left or right (\`U\`, \`D\`, \`L\` or \`R\`). Answer the length of the snake after the move.

The body follows the head. When the new cell has food, the snake eats it and becomes 1 longer, so its last cell stays where it is. Otherwise the last cell becomes empty. This happens before the head arrives, so the head may go to the cell that the last cell just left.

When the head leaves the board or hits the snake, answer \`CRASH\`. The game is over then, and every later command gets \`OVER\`.

Limits: the board is at most 50 by 50, and there are at most 2,000 commands.`,
examples:[[['3 2','FOOD 1 0','FOOD 1 0','MOVE R','MOVE R','MOVE D','MOVE D','MOVE L'],['OK','TAKEN','2','2','2','CRASH','OVER']],[['3 3','FOOD 1 0','FOOD 1 1','FOOD 0 1','MOVE R','MOVE D','MOVE L','MOVE U','FOOD 1 1'],['OK','OK','OK','2','3','4','4','TAKEN']]],
more:[['4 4','FOOD 0 0','FOOD 1 0','FOOD 2 0','MOVE R','MOVE R','MOVE L'],['1 1','FOOD 0 0','MOVE L','FOOD 0 0']],
random:r=>{let x=0,y=0;return ['6 6',...many(60,()=>{if(r(3)===0)return `FOOD ${r(6)} ${r(6)}`;const go=[['U',0,-1],['D',0,1],['L',-1,0],['R',1,0]].filter(([,a,b])=>x+a>=0&&x+a<6&&y+b>=0&&y+b<6),[d,a,b]=r.pick(go);x+=a;y+=b;return 'MOVE '+d;})];},
solution:class Board {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.snake = ['0 0']; // the head is first
    this.meals = new Set();
    this.over = false;
  }

  food(x, y) {
    if (this.over) return 'OVER';
    const cell = `${x} ${y}`;
    if (this.meals.has(cell) || this.snake.includes(cell)) return 'TAKEN';
    this.meals.add(cell);
    return 'OK';
  }

  move(direction) {
    if (this.over) return 'OVER';
    const [dx, dy] = {U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0]}[direction];
    const [x, y] = this.snake[0].split(' ').map(Number), cell = `${x + dx} ${y + dy}`;
    if (!this.meals.delete(cell)) this.snake.pop();
    const outside = x + dx < 0 || y + dy < 0 || x + dx >= this.width || y + dy >= this.height;
    if (outside || this.snake.includes(cell)) {
      this.over = true;
      return 'CRASH';
    }
    this.snake.unshift(cell);
    return this.snake.length;
  }
}},
two:{methods:[['FOOD','food',['x:int','y:int']],['MOVE','move',['direction']],['WALL','wall',['x:int','y:int']],['GOLD','gold',['x:int','y:int']]],hint:'Store how many cells the snake still has to grow. In each move, either use one of them or take the last cell away.',
text:`Players find the game too simple. The designers send a list of changes.

- The board has no edge any more. A snake that leaves on one side comes in on the opposite side.
- \`WALL 2 2\`: put a wall on this cell. The snake crashes when its head hits a wall.
- \`GOLD 4 0\`: put golden food on this cell. It makes the snake 3 cells longer instead of 1. The snake grows by one cell in the move that eats the food, and by one cell in each of the next two moves. When it eats more food in the meantime, everything adds up.
- \`FOOD\`, \`WALL\` and \`GOLD\` answer \`OK\`, or \`TAKEN\` when the cell has the snake, a wall or any food.

\`MOVE\` still answers the length after the move, or \`CRASH\`. In a move in which the snake grows, its last cell stays where it is.`,
examples:[[['4 2','GOLD 3 0','MOVE L','MOVE L','MOVE L','MOVE L','MOVE D'],['OK','2','3','4','4','4']],[['3 3','WALL 1 1','GOLD 1 1','MOVE U','MOVE R','MOVE U','MOVE U'],['OK','TAKEN','1','1','CRASH','OVER']]],
more:[['5 1','GOLD 1 0','FOOD 2 0','MOVE R','MOVE R','MOVE R','MOVE R','MOVE R','WALL 0 0'],['3 1','WALL 0 0','MOVE R','WALL 0 0','MOVE L']],
random:r=>['7 7',...many(70,()=>r(5)?'MOVE '+r.pick(r(4)?['R','D']:['U','L','R','D']):`${r.pick(['FOOD','GOLD','FOOD','WALL'])} ${r(7)} ${r(7)}`)],
solution:class Board {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.snake = ['0 0']; // the head is first
    this.things = new Map(); // cell -> how much the snake grows, 0 for a wall
    this.growing = 0;
    this.over = false;
  }

  put(x, y, growth) {
    if (this.over) return 'OVER';
    const cell = `${x} ${y}`;
    if (this.things.has(cell) || this.snake.includes(cell)) return 'TAKEN';
    this.things.set(cell, growth);
    return 'OK';
  }

  food(x, y) {
    return this.put(x, y, 1);
  }

  gold(x, y) {
    return this.put(x, y, 3);
  }

  wall(x, y) {
    return this.put(x, y, 0);
  }

  move(direction) {
    if (this.over) return 'OVER';
    const [dx, dy] = {U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0]}[direction];
    const [x, y] = this.snake[0].split(' ').map(Number);
    const cell = `${(x + dx + this.width) % this.width} ${(y + dy + this.height) % this.height}`;
    const thing = this.things.get(cell);
    if (thing) {
      this.growing += thing;
      this.things.delete(cell);
    }
    if (this.growing) this.growing--;
    else this.snake.pop();
    if (thing === 0 || this.snake.includes(cell)) {
      this.over = true;
      return 'CRASH';
    }
    this.snake.unshift(cell);
    return this.snake.length;
  }
}}});

add({id:'mc-line-editor',title:'Build a one-line text editor',topic:'Undo and redo',level:'Medium',cls:'Editor',about:'Holds one line of text and a cursor.',setup:[],
one:{methods:[['TYPE','type',['text']],['ERASE','erase',['count:int']],['LEFT','left',['count:int']],['RIGHT','right',['count:int']]],hint:'Keep the text before the cursor and the text after it as two separate values.',
text:`A till in a shop has a small screen with one line. Your program holds its text and its cursor. At the start the line is empty.

- \`TYPE abc\`: put this text in at the cursor. The cursor is behind it after that.
- \`ERASE 2\`: remove 2 characters before the cursor, or fewer when there are not so many.
- \`LEFT 3\` and \`RIGHT 3\`: move the cursor by 3 characters. It stops at the start and at the end.

Answer every command with the whole line, with a \`|\` where the cursor is, such as \`ab|c\`.

Limits: at most 1,000 commands. A text has 1 to 10 letters and digits, and counts are from 0 to 1,000.`,
examples:[[['TYPE hello','LEFT 2','TYPE xy','ERASE 3','RIGHT 9','ERASE 1'],['hello|','hel|lo','helxy|lo','he|lo','helo|','hel|']],[['ERASE 4','LEFT 1','TYPE a','LEFT 5','ERASE 1','RIGHT 0'],['|','|','a|','|a','|a','|a']]],
more:[['TYPE a1','LEFT 1','TYPE b2','ERASE 1000','ERASE 1','RIGHT 1','ERASE 1']],
random:r=>many(120,()=>r.pick([`TYPE ${r.pick(['a','bc','def','x1'])}`,`TYPE ${r.pick(['q','rs'])}`,`ERASE ${r(4)}`,`LEFT ${r(6)}`,`RIGHT ${r(5)}`])),
solution:class Editor {
  constructor() {
    this.before = '';
    this.after = '';
  }

  show() {
    return this.before + '|' + this.after;
  }

  type(text) {
    this.before += text;
    return this.show();
  }

  erase(count) {
    this.before = this.before.slice(0, Math.max(0, this.before.length - count));
    return this.show();
  }

  jump(to) {
    const text = this.before + this.after, at = Math.min(Math.max(to, 0), text.length);
    this.before = text.slice(0, at);
    this.after = text.slice(at);
    return this.show();
  }

  left(count) {
    return this.jump(this.before.length - count);
  }

  right(count) {
    return this.jump(this.before.length + count);
  }
}},
two:{methods:[['TYPE','type',['text']],['ERASE','erase',['count:int']],['LEFT','left',['count:int']],['RIGHT','right',['count:int']],['UNDO','undo',[]],['REDO','redo',[]]],hint:'For each change, keep the line as it was just before it and just after it, both with the cursor.',
text:`Shop staff make typing mistakes, so they ask for two more buttons.

- \`UNDO\`: take back the last change of the text. The cursor goes back to where it was just before that change. Answer \`NOTHING\` when there is no change to take back.
- \`REDO\`: make the change again that was taken back last. The cursor goes to where it was just after that change. Answer \`NOTHING\` when there is none.

Only a command that changes the text counts as a change. Moving the cursor does not count, and an \`ERASE\` that removes nothing does not count. After a new change there is nothing left to \`REDO\`. A move of the cursor leaves \`REDO\` possible.

Otherwise, both commands answer with the line, like all others.`,
examples:[[['TYPE ab','TYPE cd','LEFT 1','ERASE 1','UNDO','UNDO','REDO','REDO','REDO'],['ab|','abcd|','abc|d','ab|d','abc|d','ab|','abcd|','ab|d','NOTHING']],[['UNDO','TYPE x','UNDO','ERASE 1','RIGHT 1','REDO','UNDO','TYPE y','REDO'],['NOTHING','x|','|','|','|','x|','|','y|','NOTHING']]],
more:[['TYPE abc','LEFT 3','ERASE 2','UNDO','RIGHT 1','REDO','ERASE 0','UNDO','UNDO','REDO']],
random:r=>many(200,()=>r.pick([`TYPE ${r.pick(['a','bc','def'])}`,`TYPE ${r.pick(['q','rs'])}`,`ERASE ${r(4)}`,`LEFT ${r(6)}`,`RIGHT ${r(5)}`,'UNDO','UNDO','REDO','REDO'])),
solution:class Editor {
  constructor() {
    this.line = {before: '', after: ''};
    this.done = [];   // changes as {old, next}
    this.undone = [];
  }

  show() {
    return this.line.before + '|' + this.line.after;
  }

  change(before) {
    if (before !== this.line.before) {
      const next = {before, after: this.line.after};
      this.done.push({old: this.line, next});
      this.undone = [];
      this.line = next;
    }
    return this.show();
  }

  type(text) {
    return this.change(this.line.before + text);
  }

  erase(count) {
    return this.change(this.line.before.slice(0, Math.max(0, this.line.before.length - count)));
  }

  jump(to) {
    const text = this.line.before + this.line.after, at = Math.min(Math.max(to, 0), text.length);
    this.line = {before: text.slice(0, at), after: text.slice(at)};
    return this.show();
  }

  left(count) {
    return this.jump(this.line.before.length - count);
  }

  right(count) {
    return this.jump(this.line.before.length + count);
  }

  undo() {
    const change = this.done.pop();
    if (!change) return 'NOTHING';
    this.undone.push(change);
    this.line = change.old;
    return this.show();
  }

  redo() {
    const change = this.undone.pop();
    if (!change) return 'NOTHING';
    this.done.push(change);
    this.line = change.next;
    return this.show();
  }
}}});

add({id:'mc-print-room',title:'Run the queue of a print room',topic:'Queues',level:'Medium',cls:'PrintRoom',about:'Decides which document is printed next.',setup:[],
one:{methods:[['ADD','add',['name','pages:int','priority:int']],['NEXT','next',[]],['CANCEL','cancel',['name']]],hint:'Write one function that tells which of two documents goes first, and use it in all commands.',
text:`A college has one good printer. Staff send documents to it with a priority from 1 to 9, and a higher number is more urgent.

- \`ADD exam 12 5\`: the document \`exam\` with 12 pages and priority 5 joins the queue. Answer its place in the queue, where 1 is the next one to print. When a document with this name is waiting, answer \`WAITING\` and change nothing.
- \`NEXT\`: print the first document. Answer its name and pages, such as \`exam 12\`, or \`EMPTY\`.
- \`CANCEL exam\`: take the document out of the queue. Answer \`OK\`, or \`NONE\` when it is not waiting.

Documents with a higher priority go first. With the same priority, the one that was added first goes first. A name can be used again after the document was printed or cancelled.

Limits: at most 1,000 commands.`,
examples:[[['ADD exam 12 5','ADD menu 1 3','ADD map 4 5','ADD menu 9 9','NEXT','NEXT','NEXT','NEXT'],['1','2','2','WAITING','exam 12','map 4','menu 1','EMPTY']],[['CANCEL x','ADD x 1 1','ADD y 2 1','CANCEL x','ADD x 3 1','NEXT'],['NONE','1','2','OK','2','y 2']]],
more:[['ADD a 1 1','ADD b 1 9','ADD c 1 5','ADD d 1 9','CANCEL b','NEXT','NEXT','NEXT']],
random:r=>many(180,()=>r.pick([`ADD d${r(12)} ${1+r(20)} ${1+r(9)}`,`ADD d${r(12)} ${1+r(20)} ${1+r(9)}`,'NEXT','CANCEL d'+r(12)])),
solution:class PrintRoom {
  constructor() {
    this.queue = []; // always in printing order
  }

  add(name, pages, priority) {
    if (this.queue.some(doc => doc.name === name)) return 'WAITING';
    let at = this.queue.findIndex(doc => doc.priority < priority);
    if (at < 0) at = this.queue.length;
    this.queue.splice(at, 0, {name, pages, priority});
    return at + 1;
  }

  next() {
    const doc = this.queue.shift();
    return doc ? `${doc.name} ${doc.pages}` : 'EMPTY';
  }

  cancel(name) {
    const at = this.queue.findIndex(doc => doc.name === name);
    if (at < 0) return 'NONE';
    this.queue.splice(at, 1);
    return 'OK';
  }
}},
two:{methods:[['ADD','add',['name','pages:int','priority:int']],['NEXT','next',[]],['CANCEL','cancel',['name']],['CHANGE','change',['name','priority:int']],['QUEUE','list',[]]],hint:'All waiting documents rise together, so their order does not change. It is enough to know how far a document has risen when it is compared with a new one.',
text:`Documents with a low priority sometimes wait for days. The college wants a fairer queue.

- After every third document that is printed, the priority of all waiting documents goes up by 1. It can go above 9. The count starts with the first document that is printed, and a \`NEXT\` with the answer \`EMPTY\` does not count.
- \`CHANGE exam 7\`: the waiting document gets this priority from now on. Among documents with the same priority it now counts as the newest, also when the number did not change. Answer its new place in the queue, or \`NONE\` when it is not waiting.
- \`QUEUE\`: answer the names of all waiting documents in printing order, with a space between them, or \`EMPTY\`.

The other commands stay the same. With the same priority, the document that was added or changed first goes first.`,
examples:[[['ADD low 1 1','ADD a 1 2','ADD b 1 2','ADD c 1 2','NEXT','NEXT','NEXT','ADD d 5 2','QUEUE','NEXT'],['1','1','2','3','a 1','b 1','c 1','2','low d','low 1']],[['ADD x 1 4','ADD y 1 4','CHANGE x 4','QUEUE','CHANGE x 5','CHANGE z 1','QUEUE'],['1','2','2','y x','1','NONE','x y']]],
more:[['QUEUE','NEXT','NEXT','NEXT','ADD a 1 9','ADD b 1 1','ADD c 1 1','ADD d 1 1','NEXT','NEXT','NEXT','CHANGE d 1','ADD e 1 1','ADD f 1 2','QUEUE']],
random:r=>many(260,()=>r.pick([`ADD d${r(14)} ${1+r(20)} ${1+r(5)}`,`ADD d${r(14)} ${1+r(20)} ${1+r(5)}`,`ADD d${r(14)} ${1+r(20)} ${1+r(5)}`,'NEXT','NEXT',`CHANGE d${r(14)} ${1+r(6)}`,'QUEUE',r(2)?'QUEUE':'CANCEL d'+r(14)])),
solution:class PrintRoom {
  constructor() {
    this.queue = []; // always in printing order
    this.printed = 0;
  }

  // Priorities are stored without the rise that came before the document, so old ones never need an update.
  insert(doc, priority) {
    doc.priority = priority - Math.floor(this.printed / 3);
    let at = this.queue.findIndex(other => other.priority < doc.priority);
    if (at < 0) at = this.queue.length;
    this.queue.splice(at, 0, doc);
    return at + 1;
  }

  take(name) {
    const at = this.queue.findIndex(doc => doc.name === name);
    return at < 0 ? null : this.queue.splice(at, 1)[0];
  }

  add(name, pages, priority) {
    if (this.queue.some(doc => doc.name === name)) return 'WAITING';
    return this.insert({name, pages}, priority);
  }

  next() {
    const doc = this.queue.shift();
    if (!doc) return 'EMPTY';
    this.printed++;
    return `${doc.name} ${doc.pages}`;
  }

  cancel(name) {
    return this.take(name) ? 'OK' : 'NONE';
  }

  change(name, priority) {
    const doc = this.take(name);
    return doc ? this.insert(doc, priority) : 'NONE';
  }

  list() {
    return this.queue.map(doc => doc.name).join(' ') || 'EMPTY';
  }
}}});

add({id:'mc-rider-dispatch',title:'Send the nearest delivery rider',topic:'Dispatch',level:'Hard',cls:'Dispatch',about:'Gives food orders to riders.',setup:[],
one:{methods:[['RIDER','rider',['name','x:int','y:int']],['ORDER','order',['id','x:int','y:int']],['DONE','done',['id']]],hint:'Give each rider a place and the order they carry. A rider without an order is free.',
text:`A kitchen sends riders through a city with straight streets. The distance between two places is the difference in \`x\` plus the difference in \`y\`, both without a sign.

- \`RIDER asha 2 5\`: Asha is at this place. She may be new, or a free rider who tells a new place. Answer \`OK\`. When she carries an order, answer \`BUSY\` and change nothing.
- \`ORDER o1 4 4\`: an order for this place. Give it to the nearest free rider. When riders are equally near, take the first name in the alphabet. Answer the name of the rider, or \`NONE\` when nobody is free. In that case the order is lost.
- \`DONE o1\`: the order arrived. The rider is free again and is now at the place of the order. Answer the name of the rider, or \`UNKNOWN\` when nobody carries this order.

Limits: at most 1,000 commands, and places from 0 to 1,000. An id is used for one order only.`,
examples:[[['RIDER asha 0 0','RIDER ben 5 5','ORDER o1 1 1','ORDER o2 0 0','ORDER o3 9 9','DONE o1','ORDER o4 1 2'],['OK','OK','asha','ben','NONE','asha','asha']],[['RIDER dev 2 0','RIDER chitra 0 2','ORDER p1 1 1','RIDER chitra 9 9','DONE p2','DONE p1','DONE p1'],['OK','OK','chitra','BUSY','UNKNOWN','chitra','UNKNOWN']]],
more:[['ORDER a 1 1','RIDER z 3 3','RIDER z 1 1','ORDER b 1 1','DONE a','DONE b']],
random:r=>{let id=0;return many(200,()=>r.pick([()=>`RIDER ${r.pick(names)} ${r(12)} ${r(12)}`,()=>`ORDER o${++id} ${r(12)} ${r(12)}`,()=>`ORDER o${++id} ${r(12)} ${r(12)}`,()=>'DONE o'+(Math.max(1,id-r(6))),()=>'DONE o'+(Math.max(1,id-r(16))),()=>'DONE o'+(Math.max(1,id-r(16)))])());},
solution:class Dispatch {
  constructor() {
    this.riders = new Map(); // name -> {name, x, y, order}
    this.carriers = new Map(); // order id -> rider
  }

  rider(name, x, y) {
    if (this.riders.get(name)?.order) return 'BUSY';
    this.riders.set(name, {name, x, y, order: null});
    return 'OK';
  }

  order(id, x, y) {
    const distance = rider => Math.abs(rider.x - x) + Math.abs(rider.y - y);
    let best = null;
    for (const rider of this.riders.values()) {
      if (rider.order) continue;
      const nearer = best ? distance(rider) - distance(best) : -1;
      if (nearer < 0 || (nearer === 0 && rider.name < best.name)) best = rider;
    }
    if (!best) return 'NONE';
    best.order = {id, x, y};
    this.carriers.set(id, best);
    return best.name;
  }

  done(id) {
    const rider = this.carriers.get(id);
    if (!rider) return 'UNKNOWN';
    this.carriers.delete(id);
    rider.x = rider.order.x;
    rider.y = rider.order.y;
    rider.order = null;
    return rider.name;
  }
}},
two:{methods:[['RIDER','rider',['name','x:int','y:int']],['ORDER','order',['id','x:int','y:int']],['DONE','done',['id']],['CANCEL','cancel',['id']]],hint:'Several commands make a rider free. Let all of them call one function that looks for a waiting order.',
text:`The kitchen does not want to lose orders any more.

- When nobody is free, an \`ORDER\` now waits. Answer \`WAIT\` instead of \`NONE\`.
- As soon as a rider is free, the rider takes the nearest waiting order. When orders are equally near, take the one that came first. This can happen after \`RIDER\`, \`DONE\` and \`CANCEL\`.
- \`CANCEL o1\`: the customer does not want the order any more. When it is waiting, remove it and answer \`OK\`. When a rider carries it, the rider is free again at the place where they were before they got the order. Answer the name of the rider. Answer \`UNKNOWN\` for any other id.

When a rider takes a waiting order, add it to the answer of the command:

- \`RIDER\` answers \`OK, takes o5\`.
- \`DONE\` and \`CANCEL\` answer \`asha, takes o5\`.

When the rider takes none, the answers are the same as before.`,
examples:[[['ORDER o1 5 5','ORDER o2 1 1','RIDER asha 0 0','DONE o2','ORDER o3 2 2','DONE o1','CANCEL o3','CANCEL o3'],['WAIT','WAIT','OK, takes o2','asha, takes o1','WAIT','asha, takes o3','asha','UNKNOWN']],[['RIDER ben 3 3','ORDER p1 9 9','ORDER p2 4 4','ORDER p3 2 2','CANCEL p2','CANCEL p1','CANCEL p3','ORDER p4 3 3'],['OK','ben','WAIT','WAIT','OK','ben, takes p3','ben','ben']]],
more:[['ORDER a 0 4','ORDER b 4 0','RIDER z 2 2','RIDER y 9 9','ORDER c 1 1','CANCEL a','CANCEL b','DONE c','CANCEL c']],
random:r=>{let id=0;return many(280,()=>r.pick([()=>`RIDER ${r.pick(names.slice(0,5))} ${r(12)} ${r(12)}`,()=>`ORDER o${++id} ${r(12)} ${r(12)}`,()=>`ORDER o${++id} ${r(12)} ${r(12)}`,()=>'DONE o'+(Math.max(1,id-r(14))),()=>'DONE o'+(Math.max(1,id-r(14))),()=>'CANCEL o'+(Math.max(1,id-r(12)))])());},
solution:class Dispatch {
  constructor() {
    this.riders = new Map(); // name -> {name, x, y, order}
    this.carriers = new Map(); // order id -> rider
    this.waiting = []; // oldest first
  }

  distance(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }

  give(order, rider) {
    rider.order = order;
    this.carriers.set(order.id, rider);
  }

  // Returns the end of the answer for a rider who just became free.
  free(rider) {
    rider.order = null;
    let best = null;
    for (const order of this.waiting)
      if (!best || this.distance(order, rider) < this.distance(best, rider)) best = order;
    if (!best) return '';
    this.waiting.splice(this.waiting.indexOf(best), 1);
    this.give(best, rider);
    return `, takes ${best.id}`;
  }

  rider(name, x, y) {
    if (this.riders.get(name)?.order) return 'BUSY';
    const rider = {name, x, y, order: null};
    this.riders.set(name, rider);
    return 'OK' + this.free(rider);
  }

  order(id, x, y) {
    const order = {id, x, y};
    let best = null;
    for (const rider of this.riders.values()) {
      if (rider.order) continue;
      const nearer = best ? this.distance(rider, order) - this.distance(best, order) : -1;
      if (nearer < 0 || (nearer === 0 && rider.name < best.name)) best = rider;
    }
    if (!best) {
      this.waiting.push(order);
      return 'WAIT';
    }
    this.give(order, best);
    return best.name;
  }

  done(id) {
    const rider = this.carriers.get(id);
    if (!rider) return 'UNKNOWN';
    this.carriers.delete(id);
    rider.x = rider.order.x;
    rider.y = rider.order.y;
    return rider.name + this.free(rider);
  }

  cancel(id) {
    const at = this.waiting.findIndex(order => order.id === id);
    if (at >= 0) {
      this.waiting.splice(at, 1);
      return 'OK';
    }
    const rider = this.carriers.get(id);
    if (!rider) return 'UNKNOWN';
    this.carriers.delete(id);
    return rider.name + this.free(rider);
  }
}}});

add({id:'mc-grain-market',title:'Match buyers and sellers of grain',topic:'Markets',level:'Hard',cls:'Market',about:'Matches offers to buy with offers to sell.',setup:[],
one:{methods:[['BUY','buy',['id','bags:int','price:int']],['SELL','sell',['id','bags:int','price:int']],['BEST','best',[]]],hint:'Keep the two sides sorted, with the best offer first. Buying and selling is then the same loop with the sides swapped.',
text:`Farmers and shops trade bags of grain on an online market. An offer to buy has the highest price that the buyer pays for a bag. An offer to sell has the lowest price that the seller accepts.

- \`BUY b1 10 50\`: \`b1\` wants 10 bags for at most 50 rupees each.
- \`SELL s1 4 45\`: \`s1\` sells 4 bags for at least 45 rupees each.

A new offer trades at once with waiting offers of the other side, as long as the prices fit. It takes the best price first: the lowest one for a buyer, the highest one for a seller. With the same price, the older offer goes first. Every trade happens at the price of the waiting offer. Bags that find no partner wait on the market.

Answer all trades in the order in which they happen, as the id of the waiting offer, the bags and the price: \`s1 4@45, s2 6@50\`. Without a trade, answer \`WAIT\`.

- \`BEST\`: answer the best waiting offers with all bags at that price, such as \`BUY 9@44 SELL 6@50\`. Write \`-\` for a side without offers, such as \`BUY - SELL 6@50\`.

Limits: at most 1,000 commands. Bags and prices are from 1 to 1,000, and an id is used once.`,
examples:[[['SELL s1 4 45','SELL s2 8 50','SELL s3 5 45','BEST','BUY b1 10 50','BEST'],['WAIT','WAIT','WAIT','BUY - SELL 9@45','s1 4@45, s3 5@45, s2 1@50','BUY - SELL 7@50']],[['BUY b1 5 40','BUY b2 5 42','SELL s1 7 41','SELL s2 3 40','BEST'],['WAIT','WAIT','b2 5@42','b1 3@40','BUY 2@40 SELL 2@41']]],
more:[['BEST','BUY a 1 10','BUY b 1 10','BUY c 1 10','SELL d 2 1','BEST','SELL e 5 10','BEST']],
random:r=>{let id=0;return many(200,()=>r(5)?`${r.pick(['BUY','SELL'])} t${++id} ${1+r(12)} ${20+r(12)}`:'BEST');},
solution:class Market {
  constructor() {
    this.sides = {BUY: [], SELL: []}; // best offer first
  }

  trade(side, id, bags, price) {
    const mine = this.sides[side], other = this.sides[side === 'BUY' ? 'SELL' : 'BUY'];
    const better = side === 'BUY' ? (a, b) => a > b : (a, b) => a < b;
    const trades = [];
    while (bags && other.length && !better(other[0].price, price)) {
      const offer = other[0], count = Math.min(bags, offer.bags);
      trades.push(`${offer.id} ${count}@${offer.price}`);
      bags -= count;
      offer.bags -= count;
      if (!offer.bags) other.shift();
    }
    if (bags) {
      const at = mine.findIndex(offer => better(price, offer.price));
      mine.splice(at < 0 ? mine.length : at, 0, {id, bags, price});
    }
    return trades.join(', ') || 'WAIT';
  }

  buy(id, bags, price) {
    return this.trade('BUY', id, bags, price);
  }

  sell(id, bags, price) {
    return this.trade('SELL', id, bags, price);
  }

  best() {
    return ['BUY', 'SELL'].map(side => {
      const offers = this.sides[side].filter((offer, i, all) => offer.price === all[0].price);
      return `${side} ` + (offers.length ? `${offers.reduce((sum, offer) => sum + offer.bags, 0)}@${offers[0].price}` : '-');
    }).join(' ');
  }
}},
two:{methods:[['BUY','buy',['id','bags:int','price:int']],['SELL','sell',['id','bags:int','price:int']],['BEST','best',[]],['CANCEL','cancel',['id']],['NOW','now',['bags:int']],['ALL','all',['bags:int','price:int']]],hint:'Split the trading loop from the step that puts the rest on the market. The new commands use the loop and skip that step.',
text:`Traders ask for more control. Three commands are new.

- \`CANCEL s2\`: take a waiting offer off the market. Answer the bags that were left in it, or \`NONE\` when it does not wait there.
- \`NOW 12\`: buy up to 12 bags at once, whatever they cost. Bags that nobody sells are not bought and do not wait. Answer the trades, or \`NONE\` when there are no sellers.
- \`ALL 12 50\`: buy exactly 12 bags for at most 50 rupees each, or nothing at all. Answer the trades. When the waiting sellers do not have enough bags at prices that fit, change nothing and answer \`NONE\`.

\`NOW\` and \`ALL\` take the cheapest bags first and the older offer first, like \`BUY\`. The other commands stay the same.`,
examples:[[['SELL s1 4 45','SELL s2 8 50','ALL 13 60','ALL 6 49','ALL 5 50','CANCEL s1','CANCEL s2','NOW 3'],['WAIT','WAIT','NONE','NONE','s1 4@45, s2 1@50','NONE','7','NONE']],[['SELL s1 2 30','SELL s2 2 90','NOW 9','BEST','BUY b1 5 10','SELL s3 1 5','CANCEL b1'],['WAIT','WAIT','s1 2@30, s2 2@90','BUY - SELL -','WAIT','b1 1@10','4']]],
more:[['SELL a 5 5','ALL 5 5','SELL b 5 5','ALL 5 4','ALL 6 5','NOW 5','BEST']],
random:r=>{let id=0;return many(260,()=>r.pick([()=>`BUY t${++id} ${1+r(12)} ${20+r(12)}`,()=>`SELL t${++id} ${1+r(12)} ${20+r(12)}`,()=>`SELL t${++id} ${1+r(12)} ${20+r(12)}`,()=>'BEST',()=>'CANCEL t'+Math.max(1,id-r(12)),()=>'NOW '+(1+r(10)),()=>`ALL ${1+r(14)} ${20+r(12)}`])());},
solution:class Market {
  constructor() {
    this.sides = {BUY: [], SELL: []}; // best offer first
  }

  better(side, a, b) {
    return side === 'BUY' ? a > b : a < b;
  }

  take(side, bags, price) {
    const other = this.sides[side === 'BUY' ? 'SELL' : 'BUY'], trades = [];
    while (bags && other.length && !this.better(side, other[0].price, price)) {
      const offer = other[0], count = Math.min(bags, offer.bags);
      trades.push(`${offer.id} ${count}@${offer.price}`);
      bags -= count;
      offer.bags -= count;
      if (!offer.bags) other.shift();
    }
    return {text: trades.join(', '), left: bags};
  }

  trade(side, id, bags, price) {
    const mine = this.sides[side], {text, left} = this.take(side, bags, price);
    if (left) {
      const at = mine.findIndex(offer => this.better(side, price, offer.price));
      mine.splice(at < 0 ? mine.length : at, 0, {id, bags: left, price});
    }
    return text || 'WAIT';
  }

  buy(id, bags, price) {
    return this.trade('BUY', id, bags, price);
  }

  sell(id, bags, price) {
    return this.trade('SELL', id, bags, price);
  }

  best() {
    return ['BUY', 'SELL'].map(side => {
      const offers = this.sides[side].filter((offer, i, all) => offer.price === all[0].price);
      return `${side} ` + (offers.length ? `${offers.reduce((sum, offer) => sum + offer.bags, 0)}@${offers[0].price}` : '-');
    }).join(' ');
  }

  cancel(id) {
    for (const offers of Object.values(this.sides)) {
      const at = offers.findIndex(offer => offer.id === id);
      if (at >= 0) return offers.splice(at, 1)[0].bags;
    }
    return 'NONE';
  }

  now(bags) {
    return this.take('BUY', bags, Infinity).text || 'NONE';
  }

  all(bags, price) {
    const ready = this.sides.SELL.filter(offer => offer.price <= price).reduce((sum, offer) => sum + offer.bags, 0);
    return ready < bags ? 'NONE' : this.take('BUY', bags, price).text;
  }
}}});

add({id:'mc-small-spreadsheet',title:'Calculate a small spreadsheet',topic:'Graphs',level:'Hard',cls:'Sheet',about:'Calculates cells that use other cells.',setup:[],
one:{methods:[['SET','set',['cell','content']],['GET','get',['cell']]],hint:'Before you store a formula, follow all cells that it uses. When you come back to the cell itself, it is a loop.',
text:`You build the part of a spreadsheet that calculates. A cell has a letter from \`A\` to \`J\` and a row from 1 to 20, such as \`B12\`. An empty cell counts as 0.

- \`SET A1 25\`: put a whole number into the cell. It can be negative. Answer the value.
- \`SET A1 =B1+C2+10\`: put a formula into the cell. It has one or more parts with \`+\` between them. Each part is a cell or a whole number without a sign. The same cell can appear more than once. Answer the value of the cell now.
- \`GET A1\`: answer the value of the cell. When a cell changes, all cells that use it change too, also over several steps.

A formula must not use its own cell, directly or over other cells. In that case answer \`LOOP\` and keep the old content.

Limits: at most 1,000 commands. All values fit into 32 bits.`,
examples:[[['SET A1 5','SET B1 =A1+A1+1','SET C1 =B1+D9','GET C1','SET A1 -2','GET C1','SET D9 10','GET C1'],['5','11','11','11','-2','-3','10','7']],[['GET J20','SET A1 =A1','SET A1 =B1','SET B1 =C1+1','SET C1 =A1','GET A1','SET B1 7','SET C1 =A1'],['0','LOOP','0','1','LOOP','1','7','7']]],
more:[['SET A1 =B1','SET B1 =C1','SET C1 =D1','SET D1 =A1+B1','SET D1 3','GET A1','SET B1 =3','SET D1 =A1+B1','GET C1']],
random:r=>{const cell=()=>r.pick(['A','B','C'])+(1+r(5));return many(180,()=>r(3)===0?'GET '+cell():r(3)===0?`SET ${cell()} ${r(40)-15}`:`SET ${cell()} =${many(1+r(2),()=>r(4)?cell():String(r(20))).join('+')}`);},
solution:class Sheet {
  constructor() {
    this.cells = new Map(); // cell -> list of parts, each a number or a cell name
  }

  parse(content) {
    if (!content.startsWith('=')) return [Number(content)];
    return content.slice(1).split('+').map(part => (/^\d/.test(part) ? Number(part) : part));
  }

  uses(parts, target, seen = new Set()) {
    return parts.some(part => {
      if (typeof part === 'number' || seen.has(part)) return false;
      seen.add(part);
      return part === target || this.uses(this.cells.get(part) || [], target, seen);
    });
  }

  value(cell, known = new Map()) {
    if (!known.has(cell)) {
      const parts = this.cells.get(cell) || [];
      known.set(cell, parts.reduce((sum, part) => sum + (typeof part === 'number' ? part : this.value(part, known)), 0));
    }
    return known.get(cell);
  }

  set(cell, content) {
    const parts = this.parse(content);
    if (this.uses(parts, cell)) return 'LOOP';
    this.cells.set(cell, parts);
    return this.value(cell);
  }

  get(cell) {
    return this.value(cell);
  }
}},
two:{methods:[['SET','set',['cell','content']],['GET','get',['cell']],['CLEAR','clear',['cell']],['USERS','users',['cell']]],hint:'Turn an area into the list of its cells when you read the formula. Then the rest of your program hardly changes.',
text:`People start to use the sheet for real tables, and they need more.

- A part of a formula can now be an area, such as \`B2:D5\`. It means the sum of all cells in the rectangle from \`B2\` to \`D5\`. The first cell is always at the top left, and the second one at the bottom right. They can be the same cell. Example: \`SET E1 =A1:A20+5\`.
- The rule about loops also holds for areas. Every cell in the area counts as used, also when it is empty.
- \`CLEAR A1\`: make the cell empty. Answer \`OK\`.
- \`USERS A1\`: answer all cells whose formula uses \`A1\`, directly or over other cells. Sort by letter, then by row as a number, with a space between them. Answer \`NONE\` when there are none.`,
examples:[[['SET A1 1','SET A2 2','SET B2 4','SET C1 =A1:B2+10','SET D1 =C1+C1','USERS A2','CLEAR A2','GET D1'],['1','2','4','17','34','C1 D1','OK','30']],[['SET B1 =A1:C2','SET A10 =B2:B2','SET A9 =A10','SET B2 =A9','USERS B2','SET B2 3','USERS B1'],['LOOP','0','0','LOOP','A9 A10','3','NONE']]],
more:[['SET A1 =A2:A20','SET A20 5','SET A3 =A4:A20','GET A1','SET A20 =A1','USERS A20','CLEAR A1','SET A20 =A1','GET A3']],
random:r=>{const cell=()=>r.pick(['A','B','C'])+(1+r(4)),area=()=>{const a=r(3),b=1+r(4),c=a+r(3-a),d=b+r(5-b);return 'ABC'[a]+b+':'+'ABC'[c]+d;};return many(240,()=>r.pick([()=>'GET '+cell(),()=>'USERS '+cell(),()=>'CLEAR '+cell(),()=>`SET ${cell()} ${r(40)-15}`,()=>`SET D${1+r(12)} =${area()}`,()=>`SET ${cell()} =${many(1+r(2),()=>r.pick([cell,area,()=>String(r(20)),cell])()).join('+')}`])());},
solution:class Sheet {
  constructor() {
    this.cells = new Map(); // cell -> list of parts, each a number or a cell name
  }

  area(text) {
    const [from, to] = text.split(':'), list = [];
    for (let column = from.charCodeAt(0); column <= to.charCodeAt(0); column++)
      for (let row = Number(from.slice(1)); row <= Number(to.slice(1)); row++) list.push(String.fromCharCode(column) + row);
    return list;
  }

  parse(content) {
    if (!content.startsWith('=')) return [Number(content)];
    return content.slice(1).split('+').flatMap(part => (/^\d/.test(part) ? Number(part) : part.includes(':') ? this.area(part) : part));
  }

  uses(parts, target, seen = new Set()) {
    return parts.some(part => {
      if (typeof part === 'number' || seen.has(part)) return false;
      seen.add(part);
      return part === target || this.uses(this.cells.get(part) || [], target, seen);
    });
  }

  value(cell, known = new Map()) {
    if (!known.has(cell)) {
      const parts = this.cells.get(cell) || [];
      known.set(cell, parts.reduce((sum, part) => sum + (typeof part === 'number' ? part : this.value(part, known)), 0));
    }
    return known.get(cell);
  }

  set(cell, content) {
    const parts = this.parse(content);
    if (this.uses(parts, cell)) return 'LOOP';
    this.cells.set(cell, parts);
    return this.value(cell);
  }

  get(cell) {
    return this.value(cell);
  }

  clear(cell) {
    this.cells.delete(cell);
    return 'OK';
  }

  users(cell) {
    const found = [...this.cells.keys()].filter(other => this.uses(this.cells.get(other), cell));
    found.sort((a, b) => (a[0] === b[0] ? a.slice(1) - b.slice(1) : a < b ? -1 : 1));
    return found.join(' ') || 'NONE';
  }
}}});

const worth={Easy:[4,6],Medium:[10,15],Hard:[20,30]},time={Easy:[15,15],Medium:[20,25],Hard:[30,30]};
export const designBank=list.flatMap((p,n)=>[p.one,p.two].map((part,i)=>{
  const design={cls:p.cls,about:p.about,setup:p.setup,methods:part.methods},solution=jsSolve(design)+'\n'+part.solution.toString()+'\n',solve=new Function(solution+'\nreturn solve;')();
  const hidden=[...part.more,...many(p.topic==='Games'?8:2,k=>part.random(random(100+k*400+n*10+i)))];
  return {id:p.id+(i?'-2':''),category:'Machine coding',language:'javascript',title:p.title,topic:p.topic,level:p.level,points:worth[p.level][i],minutes:time[p.level][i],description:part.text,hint:part.hint,starter:jsStarter(design),solution,design:JSON.stringify(design),partOf:i?p.id:'',
    tests:[...part.examples.map(([input,expected])=>({args:[input],expected,hidden:false})),...hidden.map(input=>({args:[input],expected:solve([...input]),hidden:true}))]};
}));
