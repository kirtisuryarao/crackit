// Original low-level design problems: a short brief, questions to ask, a model answer with a class diagram,
// and a program with tests. The hard part of each program is the model program with some methods taken out.
import {jsSolve,jsStarter} from './quest-design.mjs';
import {random,many} from './quest-bank-design.mjs';
export const NOTES=['Rules','Objects','Patterns','Concurrency','Extensions','Testing'];
const list=[],add=p=>list.push(p);

add({id:'connect-four',title:'Design connect four',level:'Easy',kind:'Games',idea:'The rules of a small game in two classes',
brief:`Two friends want to play connect four in the browser. The board stands upright, and a disc falls to the lowest empty place in its column. Four discs of one player in a line win.

They already talk about a larger board and about five in a line. Design the classes so that these are settings and not new code. The screen and a computer player are not part of the task.`,
asks:[['Which lines count?','Across, down and both diagonals. A longer line than needed wins too.'],['What happens when a column is full or does not exist?','The move is refused, and it stays the same player\'s turn.'],['Can a player take a move back?','Yes. Undo goes back as far as the start, also after the game was won.'],['Who begins, and are there always two players?','R begins and Y follows. There are always two.']],
hints:['Only the newest disc can complete a line. You never need to look at the whole board.','There are four directions. For each one, count to both sides of the new disc.','Let the board know places and discs, and let the game know turns and results.','Keep the list of columns that were played. Undo needs nothing else.'],
checks:{Rules:['A refused move changes nothing, not even the turn.','A win is checked before a draw, because the last disc can win.'],Objects:['The board and the game are two classes with one job each.','Size and winning length are values, not numbers inside the code.'],Patterns:['You did not force a pattern on a small problem, or you can say what it costs.'],Concurrency:['Two moves at the same moment cannot both count for one turn.'],Extensions:['You can say which class changes for a third player.','+A new winning rule does not touch the board.'],Testing:['One test is about a refused move.','One test wins with the disc in the middle of the line, not at its end.']},
answer:{Rules:'A disc goes to the lowest empty place of a column. A full or unknown column is refused and the turn stays. The game ends when the newest disc is part of a line of `goal` discs, or when the board is full. After the end, every move is refused, but undo opens the game again.',
Objects:'`Board` holds one stack of discs for each column. It drops, lifts and counts discs, and it knows nothing about turns. `Game` holds the board, the list of moves and the result. The player on turn follows from the number of moves, so it is not stored twice.',
Patterns:'No pattern is needed for two classes. The list of moves is a small form of the command pattern: each entry has all that undo needs. Copying the whole board for every move would be simpler to explain, but it costs memory for each move.',
Concurrency:'One game is used by one thread at a time. On a server, put a lock on each game and send the number of the expected move with each request. A second request for the same move is then refused.',
Extensions:'A third player needs a list of marks in `Game`. Another winning rule becomes an object with one method that gets the board and the newest disc. The board stays as it is in both cases.',
Testing:'Fill the gap in the middle of a line and expect a win. Drop into a full column and expect a refusal with the same player on turn. Win, undo, and play another column.'},
diagram:[[['Game','class','columns, rows, goal\nmoves: list of columns\nresult\n---\ndrop(column)\nundo()',0,0],['Board','class','stacks: discs by column\n---\ndrop(column, mark)\nlift(column)\nhasLine(column, goal)\nisFull()',1,0],['Mark','enum','R\nY',1,1]],[['Game','Board','has'],['Board','Mark','uses']]],
related:['elevator-control','lru-cache'],
code:{cls:'Game',about:'Runs one game of connect four.',setup:['columns:int','rows:int','goal:int'],methods:[['DROP','drop',['column:int']],['UNDO','undo',[]]],
text:`The first line has the number of columns, the number of rows, and the discs that a line needs. Player \`R\` begins, and then the players take turns.

- \`DROP 3\`: the player on turn drops a disc into column 3. Columns start at 1. Answer \`OK\`.
- \`UNDO\`: take back the last disc. Answer \`OK\`, or \`NOTHING\` when the board is empty. The game goes on, also after a win or a draw.

Other answers of \`DROP\`, in this order: \`OVER\` when the game has ended, \`NO COLUMN\` when the column does not exist, and \`FULL\` when it has no empty place. The turn does not change in these cases.

When the disc completes a line across, down or on a diagonal, answer \`R WINS\` or \`Y WINS\`. When it fills the board without a line, answer \`DRAW\`.

Limits: up to 20 columns and 20 rows, and at most 1,000 commands.`,
examples:[[['4 4 3','DROP 1','DROP 2','DROP 1','DROP 2','DROP 1','DROP 3','UNDO','DROP 5'],['OK','OK','OK','OK','R WINS','OVER','OK','NO COLUMN']],[['2 2 3','UNDO','DROP 1','DROP 1','DROP 1','DROP 2','DROP 2','DROP 2'],['NOTHING','OK','OK','FULL','OK','DRAW','OVER']]],
more:[['7 6 4','DROP 1','DROP 1','DROP 2','DROP 2','DROP 4','DROP 4','DROP 3'],['7 6 4',...[1,2,2,3,3,4,3,4,4,7,4].map(c=>'DROP '+c)],['7 6 4',...[7,6,6,5,5,4,5,4,4,1,4].map(c=>'DROP '+c)]],
seeds:5,random:r=>['6 5 4',...many(60,()=>r(9)?'DROP '+(1+r(6)):'UNDO')],
classes:[class Board {
  constructor(columns, rows) {
    this.rows = rows;
    this.stacks = Array.from({length: columns}, () => []);
  }

  has(column) {
    return column >= 0 && column < this.stacks.length;
  }

  // Returns false when the column is full.
  drop(column, mark) {
    if (this.stacks[column].length === this.rows) return false;
    this.stacks[column].push(mark);
    return true;
  }

  lift(column) {
    this.stacks[column].pop();
  }

  // Counts discs with this mark, starting beside the place and going in one direction.
  count(column, row, dx, dy, mark) {
    let found = 0;
    while (this.stacks[column + dx * (found + 1)]?.[row + dy * (found + 1)] === mark) found++;
    return found;
  }

  // Is the top disc of this column part of a line of at least goal discs?
  hasLine(column, goal) {
    const row = this.stacks[column].length - 1, mark = this.stacks[column][row];
    return [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dx, dy]) =>
      1 + this.count(column, row, dx, dy, mark) + this.count(column, row, -dx, -dy, mark) >= goal);
  }

  isFull() {
    return this.stacks.every(stack => stack.length === this.rows);
  }
},class Game {
  constructor(columns, rows, goal) {
    this.board = new Board(columns, rows);
    this.goal = goal;
    this.moves = [];
    this.over = false;
  }

  drop(number) {
    const column = number - 1, mark = this.moves.length % 2 ? 'Y' : 'R';
    if (this.over) return 'OVER';
    if (!this.board.has(column)) return 'NO COLUMN';
    if (!this.board.drop(column, mark)) return 'FULL';
    this.moves.push(column);
    const won = this.board.hasLine(column, this.goal);
    this.over = won || this.board.isFull();
    return won ? `${mark} WINS` : this.over ? 'DRAW' : 'OK';
  }

  undo() {
    if (!this.moves.length) return 'NOTHING';
    this.board.lift(this.moves.pop());
    this.over = false;
    return 'OK';
  }
}],hard:['count','hasLine','undo']}});

add({id:'logging-library',title:'Design a logging library',level:'Easy',kind:'Infrastructure',idea:'Settings that are passed down by name',
brief:`Every program writes a log. Your team wants its own small library for it. Each part of a program has a logger with a name, such as \`shop.pay\`. A message has a level: \`DEBUG\`, \`INFO\`, \`WARN\` or \`ERROR\`.

Messages go to one or more outputs, such as the screen and a file. In production, most parts log only warnings, but a developer sometimes wants to see everything from one part. The format of a line and the rotation of files are not part of the task.`,
asks:[['How does a developer turn on more messages for one part?','They set a level for a logger name. It also holds for all names below it, until one of these has its own level.'],['What is the level when nothing is set?','INFO.'],['Do outputs have levels too?','Yes. Each output has the lowest level that it takes.'],['Can the settings change while the program runs?','Yes, and the next message follows the new settings.']],
hints:['A message passes two gates: first the level of its logger, then the level of each output.','The names form a tree. The dots show the way to the parent.','To find the level, take the last part off the name until you find a setting.','Give all outputs the same interface, so the logger does not know what a file is.'],
checks:{Rules:['A message needs both the logger and the output to accept its level.','You say what happens without any setting.'],Objects:['Outputs share one interface.','One place holds the settings, and loggers ask it.'],Patterns:['You name the pattern behind several outputs, or explain it in your own words.'],Concurrency:['Two threads cannot mix their lines in one file.','+A slow output does not stop the program.'],Extensions:['A new kind of output needs one new class and no other change.'],Testing:['One test sets a level for a parent and logs from a child.','One test removes a setting again.']},
answer:{Rules:'The levels have an order. A logger drops a message below its level. Its level is its own setting, or the setting of the nearest name above it, or INFO. Every output drops messages below its own level.',
Objects:'`Settings` maps logger names to levels and finds the level for any name. `Output` is an interface with one method for a message; `ScreenOutput` and `FileOutput` keep it. `LogService` holds the settings and the outputs. A `Logger` is only a name with a link to the service, so it is cheap to make.',
Patterns:'The outputs are observers of the message: the service tells each one and does not know what it does. The search from a name to its parent is a small chain of responsibility. The cost is a search for each message. A cache by name removes it, and every change of a setting has to empty that cache.',
Concurrency:'Many threads log at once and settings change rarely. Replace the whole settings map when one changes, so that readers need no lock. Each output needs its own lock for a line, or a queue with one writer thread. The queue needs a limit and a rule for what to drop.',
Extensions:'A format per output becomes a second small interface. Sending errors to a phone is one new output. Neither changes the logger.',
Testing:'Set WARN for `shop` and send INFO from `shop.pay`: nothing appears. Set DEBUG for `shop.pay` and send again. Remove that setting and expect the old behaviour. Check that `shopping` does not get the level of `shop`.'},
diagram:[[['Logger','class','name\n---\ndebug(text)\ninfo(text)\nwarn(text)\nerror(text)',0,0],['LogService','class','outputs\n---\nlog(name, level, text)\naddOutput(output)',1,0],['Settings','class','levels by name\n---\nset(name, level)\nremove(name)\nlevelFor(name)',2,0],['Output','interface','write(message)',1,1],['ScreenOutput','class','lowest level',0,2],['FileOutput','class','lowest level\nfile',2,2]],[['Logger','LogService','uses'],['LogService','Settings','has'],['LogService','Output','has'],['ScreenOutput','Output','implements'],['FileOutput','Output','implements']]],
related:['rate-limiter','lru-cache'],
code:{cls:'LogService',about:'Decides which outputs get a message.',setup:[],methods:[['OUTPUT','output',['name','level']],['LEVEL','level',['logger','level']],['CLEAR','clear',['logger']],['LOG','log',['logger','level']]],
text:`The levels from low to high are \`DEBUG\`, \`INFO\`, \`WARN\` and \`ERROR\`. A logger name has parts with dots between them, such as \`shop.pay.card\`. The parents of this name are \`shop.pay\` and \`shop\`.

- \`OUTPUT file WARN\`: add an output that takes messages of level \`WARN\` and higher. When the output exists, only its level changes. Answer \`OK\`.
- \`LEVEL shop.pay DEBUG\`: set the level for this logger and all loggers below it that have no nearer setting. Answer \`OK\`.
- \`CLEAR shop.pay\`: remove the setting for exactly this name. Answer \`OK\`, or \`NONE\` when it has none.
- \`LOG shop.pay.card INFO\`: this logger sends a message of level \`INFO\`. Answer the names of all outputs that write it, in the order in which they were added, with a space between them. Answer \`DROPPED\` when no output writes it.

A logger without any setting for itself or a parent has the level \`INFO\`.

Limits: at most 1,000 commands, and at most 10 parts in a name.`,
examples:[[['OUTPUT screen DEBUG','OUTPUT file WARN','LOG shop INFO','LOG shop ERROR','LEVEL shop WARN','LOG shop.pay INFO','LEVEL shop.pay DEBUG','LOG shop.pay.card DEBUG'],['OK','OK','screen','screen file','OK','DROPPED','OK','screen']],[['LOG a ERROR','OUTPUT mail ERROR','LEVEL a.b ERROR','LOG a.bc WARN','OUTPUT mail INFO','LOG a.bc WARN','CLEAR a','CLEAR a.b','LOG a.b INFO'],['DROPPED','OK','OK','DROPPED','OK','mail','NONE','OK','mail']]],
more:[['OUTPUT constructor INFO','LEVEL constructor ERROR','LOG constructor.x WARN','LOG toString INFO']],
seeds:2,random:r=>{const L=()=>r.pick(['DEBUG','INFO','WARN','ERROR']),N=()=>many(1+r(4),()=>r.pick(['a','b'])).join('.');return many(150,()=>r.pick([()=>'LOG '+N()+' '+L(),()=>'LOG '+N()+' '+L(),()=>'LEVEL '+N()+' '+L(),()=>'CLEAR '+N(),()=>r(4)?'LOG '+N()+' '+L():`OUTPUT ${r.pick(['screen','file','mail'])} ${L()}`])());},
classes:[class Settings {
  constructor() {
    this.levels = new Map();
  }

  set(name, level) {
    this.levels.set(name, level);
  }

  remove(name) {
    return this.levels.delete(name);
  }

  // The setting of this name, or of the nearest parent that has one.
  levelFor(name) {
    for (let at = name; at; at = at.slice(0, Math.max(0, at.lastIndexOf('.'))))
      if (this.levels.has(at)) return this.levels.get(at);
    return 'INFO';
  }
},class LogService {
  constructor() {
    this.settings = new Settings();
    this.outputs = new Map(); // name -> lowest level, in the order they were added
    this.order = ['DEBUG', 'INFO', 'WARN', 'ERROR'];
  }

  output(name, level) {
    this.outputs.set(name, level);
    return 'OK';
  }

  level(logger, level) {
    this.settings.set(logger, level);
    return 'OK';
  }

  clear(logger) {
    return this.settings.remove(logger) ? 'OK' : 'NONE';
  }

  // Is this level high enough for that limit?
  passes(level, limit) {
    return this.order.indexOf(level) >= this.order.indexOf(limit);
  }

  log(logger, level) {
    if (!this.passes(level, this.settings.levelFor(logger))) return 'DROPPED';
    const names = [...this.outputs].filter(([, limit]) => this.passes(level, limit)).map(([name]) => name);
    return names.join(' ') || 'DROPPED';
  }
}],hard:['levelFor','log']}});

add({id:'vending-machine',title:'Design a vending machine',level:'Medium',kind:'Machines and places',idea:'What a machine may do, and when',
brief:`A snack machine stands in a railway station. People put in coins, choose a slot, and get a snack and their change. At any time before that, they can ask for their money back.

The machine must never keep money that is not its own. Design the classes that control it. The motor, the display and payment by card are not part of the task.`,
asks:[['Which coins are there?','1, 2, 5, 10 and 20 rupees. The machine gives every other coin back at once.'],['What if the machine cannot give the right change?','It refuses the sale and keeps the money of the customer ready. They can choose something else or take it back.'],['Can the machine use the coins of this customer as change?','Yes, all coins in the machine can be used.'],['Is one customer served at a time?','Yes.']],
hints:['Write down what each button does when there is money in the machine, and when there is none.','Taking the largest coin first can fail when some coins have run out.','Find the change before you give the snack. After that nothing can fail.','Keep the coins of the customer apart from the coins of the machine until the sale is done.'],
checks:{Rules:['Without change, the sale is refused and nothing is lost.','A refund gives back exactly what was put in.'],Objects:['Slots, coins and the control of the sale are separate.','Money is counted in whole units.'],Patterns:['You compared the state pattern with a simple check of the balance.'],Concurrency:['Two buttons pressed at once are handled one after the other.'],Extensions:['A payment by card fits in without changes to the slots.'],Testing:['One test needs change that the largest coin first would miss.','One test chooses an empty slot and then takes the money back.']},
answer:{Rules:'The balance is the sum of the coins of the customer. A sale needs a known slot, stock, enough balance and exact change. When one is missing, the answer says which one, and nothing changes. A refund returns the same coins.',
Objects:'`Slot` has a price and a quantity. `CoinBox` counts coins by value and can find change. `Machine` holds the slots, the box and the coins of the present customer, and it controls the sale.',
Patterns:'The state pattern gives one class for “no money” and one for “has money”. With two states, a check of the balance is shorter and just as clear. It becomes useful when there are more states, such as “out of order” and “giving the snack”.',
Concurrency:'The control has one queue of events from buttons and the coin slot. One thread takes them out one by one, so no lock is needed.',
Extensions:'Put a `Payment` interface between the machine and the coins, with the balance, a payment and a refund. Coins and cards are then two classes behind it.',
Testing:'Change of 6 from one coin of 5 and three coins of 2 must be 2, 2, 2. A sale without possible change leaves stock and balance as they were. Money back after a refused sale returns every coin.'},
diagram:[[['Machine','class','slots\npaid: coins of the customer\n---\ninsert(coin)\npick(slot)\ncancel()',0,0],['Slot','class','price\nquantity',1,0],['CoinBox','class','count by value\n---\nadd(coin)\ntake(coins)\nchange(amount)',1,1],['Coin','enum','1, 2, 5, 10, 20',0,1]],[['Machine','Slot','has'],['Machine','CoinBox','has'],['CoinBox','Coin','uses']]],
related:['parking-lot','elevator-control'],
code:{cls:'Machine',about:'Controls a snack machine.',setup:[],methods:[['FILL','fill',['slot','quantity:int','price:int']],['COINS','coins',['value:int','count:int']],['INSERT','insert',['value:int']],['PICK','pick',['slot']],['CANCEL','cancel',[]]],
text:`The machine takes coins of 1, 2, 5, 10 and 20 rupees. At the start it has no snacks and no coins.

- \`FILL A1 5 18\`: put 5 more snacks into slot \`A1\` and set its price to 18. Answer the number of snacks in the slot now.
- \`COINS 5 10\`: a worker adds 10 coins of 5 rupees to the machine. Answer \`OK\`.
- \`INSERT 20\`: the customer puts in a coin. Answer the money that the customer has put in so far, or \`REJECTED\` for a coin that the machine does not take.
- \`CANCEL\`: give back all coins of the customer, the largest first, such as \`20 5 5\`. Answer \`NOTHING\` when there are none.
- \`PICK A1\`: buy a snack. Answer \`SOLD, change 2\`, with all coins of the change, the largest first. Without change, answer \`SOLD, no change\`.

\`PICK\` is refused with the first of these that fits: \`UNKNOWN\` for a slot that was never filled, \`EMPTY\`, \`NEEDS 3\` with the money that is missing, and \`NO CHANGE\` when the coins do not allow the exact change. Then nothing changes, and the money of the customer stays in the machine.

For the change, all coins in the machine can be used, also those of this customer. Use the smallest number of coins. When there are several ways, take the one with more coins of the largest value, then of the next one, and so on.

Limits: at most 500 commands. Prices are from 1 to 100, and a customer never puts in more than 200 rupees.`,
examples:[[['FILL A1 2 18','INSERT 10','PICK A1','INSERT 10','PICK A1','COINS 1 2','PICK A1','PICK B2','CANCEL'],['2','10','NEEDS 8','20','NO CHANGE','OK','SOLD, change 1 1','UNKNOWN','NOTHING']],[['COINS 5 1','COINS 2 3','FILL C3 1 4','INSERT 3','INSERT 10','PICK C3','INSERT 5','INSERT 20','PICK C3','CANCEL'],['OK','OK','1','REJECTED','10','SOLD, change 2 2 2','5','25','EMPTY','20 5']]],
more:[['FILL A 9 20','INSERT 20','PICK A','INSERT 10','INSERT 10','INSERT 10','PICK A','FILL A 1 5','INSERT 5','PICK A']],
seeds:3,random:r=>{let paid=0;return ['FILL A 9 7','FILL B 9 13','FILL C 2 18','COINS 2 4',...many(150,()=>{const k=r(10);if(k<5&&paid<100){const v=r.pick([1,2,5,10,20,20]);paid+=v;return 'INSERT '+v;}if(k===5&&!r(3)){paid=0;return 'CANCEL';}if(k===6)return `FILL ${r.pick(['A','B','C'])} ${1+r(3)} ${5+r(30)}`;if(paid>60)paid=0;return paid?'PICK '+r.pick(['A','B','C']):'CANCEL';})];},
classes:[class CoinBox {
  constructor() {
    this.values = [20, 10, 5, 2, 1];
    this.counts = new Map(this.values.map(value => [value, 0]));
  }

  add(value, count) {
    this.counts.set(value, this.counts.get(value) + count);
  }

  // The coins for this amount, the largest first, or null when it is not possible.
  // A way with fewer coins wins. Among equal ways, more large coins win.
  change(amount, at = 0) {
    if (amount === 0) return [];
    if (at === this.values.length) return null;
    const value = this.values[at];
    let best = null;
    for (let used = Math.min(this.counts.get(value), Math.floor(amount / value)); used >= 0; used--) {
      const rest = this.change(amount - used * value, at + 1);
      if (rest && (!best || used + rest.length < best.length)) best = [...Array(used).fill(value), ...rest];
    }
    return best;
  }
},class Machine {
  constructor() {
    this.slots = new Map(); // name -> {quantity, price}
    this.box = new CoinBox(); // all coins, also those of the customer
    this.paid = [];
  }

  balance() {
    return this.paid.reduce((sum, value) => sum + value, 0);
  }

  fill(slot, quantity, price) {
    const all = (this.slots.get(slot)?.quantity || 0) + quantity;
    this.slots.set(slot, {quantity: all, price});
    return all;
  }

  coins(value, count) {
    this.box.add(value, count);
    return 'OK';
  }

  insert(value) {
    if (!this.box.values.includes(value)) return 'REJECTED';
    this.box.add(value, 1);
    this.paid.push(value);
    return this.balance();
  }

  give(coins) {
    for (const value of coins) this.box.add(value, -1);
    return coins.join(' ');
  }

  pick(name) {
    const slot = this.slots.get(name);
    if (!slot) return 'UNKNOWN';
    if (!slot.quantity) return 'EMPTY';
    const extra = this.balance() - slot.price;
    if (extra < 0) return `NEEDS ${-extra}`;
    const change = this.box.change(extra);
    if (!change) return 'NO CHANGE';
    slot.quantity--;
    this.paid = [];
    return change.length ? `SOLD, change ${this.give(change)}` : 'SOLD, no change';
  }

  cancel() {
    const coins = this.paid.sort((a, b) => b - a);
    this.paid = [];
    return this.give(coins) || 'NOTHING';
  }
}],hard:['change','pick']}});

add({id:'parking-lot',title:'Design a parking lot',level:'Medium',kind:'Machines and places',idea:'Several classes that work together',
brief:`A shopping centre has a parking lot with small, medium and large spots. A machine at the entrance tells each driver where to park. At the exit the driver pays for the time.

The owner changes prices often and will add spots later. Design the classes behind the two machines. Cameras and barriers are not part of the task.`,
asks:[['May a small vehicle use a large spot?','Yes, when no smaller spot is free. A large vehicle needs a large spot.'],['How is the price found?','By the size of the vehicle and each hour that was started. The first 15 minutes are free, and there is a limit for each day.'],['What if the lot is full?','The driver is sent away. There is no waiting line.'],['Can the same vehicle enter twice?','Not while it is inside.']],
hints:['Separate two questions: which spot, and how much money. They change for different reasons.','A ticket connects a vehicle, a spot and a start time.','Look for spots in the order of size, and stop at the first free one.','Count full days first. Only the rest of the time needs hours.'],
checks:{Rules:['A vehicle gets the smallest spot that fits.','The price at the limits is clear: 15 minutes, a full hour, a full day.'],Objects:['A ticket has the start time, and not the spot or the vehicle.','The price is not calculated inside the class for the lot.'],Patterns:['The price rule can be replaced. That is the strategy pattern.'],Concurrency:['Two entrances cannot give the same spot to two vehicles.','+You lock one spot or one size, and not the whole lot.'],Extensions:['A spot with a charger needs no change in the price rule.'],Testing:['One test parks a small vehicle on a larger spot.','One test checks a stay of more than one day.']},
answer:{Rules:'A spot holds at most one vehicle, and a vehicle has at most one ticket. The smallest free spot that fits is used, and among equal spots the one that was added first. A vehicle that is already inside, or a full lot, is refused without any change.',
Objects:'`Spot` has a name, a size and the vehicle on it. `Ticket` connects the vehicle, the spot and the start. `PriceRule` turns a size and a number of minutes into money. `ParkingLot` finds spots, writes tickets and closes them.',
Patterns:'`PriceRule` is a strategy, because prices change much more often than parking. The choice of the spot could be a second strategy. Leave it as a method until somebody asks for another rule.',
Concurrency:'Finding a spot and taking it must be one step. A lock for each size is enough: take the lock, take a free spot, and let go. In a database, the same is an update that only works when the spot is still free.',
Extensions:'Prices for weekends are a new price rule. Chargers are a property of a spot and a wish on the ticket. Several floors are a name in front of the spot, as long as nobody asks for the nearest floor.',
Testing:'Park a small vehicle when only a large spot is free, and then expect that a large one is refused. Leave after 15 and after 16 minutes. Stay for 24 hours and 1 minute.'},
diagram:[[['ParkingLot','class','spots\ntickets by plate\n---\nenter(vehicle, time)\nleave(plate, time)',0,0],['Ticket','class','start time',1,0],['Spot','class','name\nsize',2,0],['PriceRule','interface','price(size, minutes)',0,1],['HourlyPrice','class','free minutes\nhours per day\n---\nprice(size, minutes)',0,2],['Vehicle','class','plate\nsize',1,1],['Size','enum','S\nM\nL',2,1]],[['ParkingLot','Ticket','has'],['Ticket','Spot','uses'],['Ticket','Vehicle','uses'],['ParkingLot','PriceRule','uses'],['HourlyPrice','PriceRule','implements'],['Spot','Size','uses'],['Vehicle','Size','uses']]],
related:['vending-machine','seat-booking'],
code:{cls:'ParkingLot',about:'Gives spots to vehicles and calculates the price.',setup:[],methods:[['SPOT','spot',['name','size']],['ENTER','enter',['plate','size','time:int']],['LEAVE','leave',['plate','time:int']],['FREE','free',['size']]],
text:`Spots and vehicles have a size: \`S\`, \`M\` or \`L\`. A vehicle fits on a spot of its own size or a larger one. Times are whole minutes and never go back.

- \`SPOT a1 S\`: add a spot. Answer \`OK\`, or \`EXISTS\` when there is a spot with this name.
- \`ENTER KA01 S 100\`: the vehicle arrives at minute 100. Give it the smallest free spot that fits. Among spots of this size, take the one that was added first. Answer its name, or \`INSIDE\` when this vehicle is in the lot already, or \`FULL\` when no spot fits.
- \`LEAVE KA01 190\`: the vehicle leaves. Answer the price, or \`UNKNOWN\` when it is not in the lot.
- \`FREE S\`: answer how many free spots a vehicle of this size could use.

A stay of 15 minutes or less is free. Otherwise, every hour that was started costs 10 for \`S\`, 20 for \`M\` and 40 for \`L\`. The size of the vehicle counts, and not the size of the spot. Within each full day of 24 hours after the arrival, at most 8 hours are paid, and the same limit holds for the rest of the time after the last full day.

Limits: at most 1,000 commands, and at most 300 spots.`,
examples:[[['SPOT a1 S','SPOT b1 L','ENTER KA01 S 0','ENTER KA02 S 5','ENTER KA03 L 6','FREE S','LEAVE KA02 20','ENTER KA03 L 21','LEAVE KA01 61'],['OK','OK','a1','b1','FULL','0','0','b1','20']],[['SPOT m M','SPOT m S','ENTER X M 10','ENTER X M 11','LEAVE X 1450','LEAVE X 1452','ENTER X M 2000','LEAVE X 3441'],['OK','EXISTS','m','INSIDE','160','UNKNOWN','m','180']]],
more:[['SPOT a L','ENTER z L 0','LEAVE z 16','ENTER z L 16','LEAVE z 76','ENTER z L 76','LEAVE z 137','ENTER z L 200','LEAVE z 3500','FREE S','FREE L']],
seeds:3,random:r=>{let t=0;return [...many(8,i=>`SPOT p${i} ${r.pick(['S','M','L'])}`),...many(170,()=>{t+=r.pick([3,16,40,120,900]);const p='v'+r(12);return r.pick([()=>`ENTER ${p} ${r.pick(['S','M','L'])} ${t}`,()=>`ENTER ${p} ${r.pick(['S','M','L'])} ${t}`,()=>`LEAVE ${p} ${t}`,()=>'FREE '+r.pick(['S','M','L'])])();})];},
classes:[class HourlyPrice {
  constructor() {
    this.perHour = {S: 10, M: 20, L: 40};
    this.freeMinutes = 15;
    this.hoursPerDay = 8;
  }

  // The price for a vehicle of this size after this many minutes.
  price(size, minutes) {
    if (minutes <= this.freeMinutes) return 0;
    const days = Math.floor(minutes / 1440), rest = Math.ceil((minutes % 1440) / 60);
    return (days * this.hoursPerDay + Math.min(rest, this.hoursPerDay)) * this.perHour[size];
  }
},class ParkingLot {
  constructor() {
    this.sizes = ['S', 'M', 'L'];
    this.spots = []; // {name, size, taken}
    this.tickets = new Map(); // plate -> {spot, size, start}
    this.rule = new HourlyPrice();
  }

  // All free spots on which a vehicle of this size fits, the smallest first.
  fitting(size) {
    const order = this.sizes.slice(this.sizes.indexOf(size));
    return order.flatMap(wanted => this.spots.filter(spot => spot.size === wanted && !spot.taken));
  }

  spot(name, size) {
    if (this.spots.some(spot => spot.name === name)) return 'EXISTS';
    this.spots.push({name, size, taken: false});
    return 'OK';
  }

  enter(plate, size, time) {
    if (this.tickets.has(plate)) return 'INSIDE';
    const spot = this.fitting(size)[0];
    if (!spot) return 'FULL';
    spot.taken = true;
    this.tickets.set(plate, {spot, size, start: time});
    return spot.name;
  }

  leave(plate, time) {
    const ticket = this.tickets.get(plate);
    if (!ticket) return 'UNKNOWN';
    this.tickets.delete(plate);
    ticket.spot.taken = false;
    return this.rule.price(ticket.size, time - ticket.start);
  }

  free(size) {
    return this.fitting(size).length;
  }
}],hard:['price','fitting']}});

add({id:'lru-cache',title:'Design an LRU cache',level:'Medium',kind:'Infrastructure',idea:'The same speed, however much is stored',
brief:`A news site asks its database for the same few articles again and again. A cache in memory should keep the results, but only a fixed number of them. When it is full, the entry that nobody used for the longest time goes away.

Reading and writing must take the same short time for 10 entries and for a million. Entries that expire after some time are not part of the task.`,
asks:[['What counts as a use?','Reading an entry that exists, and writing one. A question for a missing key does not count.'],['Does writing an existing key remove another entry?','No. It only gets the new value.'],['Can the size change while the program runs?','Yes. When it gets smaller, the oldest entries go away at once.'],['Will there be other rules than “longest unused”?','Perhaps later. Say where such a rule would go.']],
hints:['You need two things at once: find a key quickly, and know the order of use.','A map finds the key. A list keeps the order.','Taking an entry out of the middle of a list is quick when the entry knows both neighbours.','Two extra entries at the ends of the list save you all checks for an empty list.'],
checks:{Rules:['Every read that finds something changes the order.','A new value for an old key removes nothing.'],Objects:['The map points to the entry in the list, and the entry knows its key.','You explain why each operation takes constant time.'],Patterns:['The rule for removing can be replaced without changing the map.'],Concurrency:['Reading changes the order, so readers need the lock too.','+You know a way to have less waiting, such as several smaller caches.'],Extensions:['You can say what changes for entries that expire.'],Testing:['One test reads an old entry just before another one is added.','One test uses size 1.']},
answer:{Rules:'There are never more entries than the size allows. The list has every entry exactly once, from the newest use to the oldest. Reading a missing key changes nothing.',
Objects:'`Entry` has a key, a value and links to both neighbours. `UseList` puts an entry at the front, takes any entry out, and gives the last one. `Cache` has the map from keys to entries and uses the list. An entry needs its key, because the cache must delete it from the map when the entry is dropped.',
Patterns:'The list is one possible rule for removing. With an interface that has `used(entry)` and `next to drop`, a rule that counts uses can take its place. Without a second rule, this interface is only extra code.',
Concurrency:'A read moves an entry, so a lock for readers and writers does not help. One lock around each operation is right for most programs, because each operation is short. To have less waiting, split the keys over several caches with a lock each. The order is then only right inside each of them.',
Extensions:'Expiry needs a time in the entry and a check when it is read. A limit by memory needs a size in the entry, and dropping becomes a loop.',
Testing:'Fill the cache, read the oldest entry, add one more, and expect that the second oldest is gone. Repeat with size 1. Write an old key again and check that nothing was dropped.'},
diagram:[[['Cache','class','size\nentries by key\n---\nget(key)\nput(key, value)\nresize(size)',0,0],['UseList','class','first, last\n---\naddFirst(entry)\nremove(entry)\noldest()',1,0],['Entry','class','key, value\nbefore, after',0,1],['DropRule','interface','used(entry)\ntoDrop()',1,1]],[['Cache','UseList','has'],['Cache','Entry','has'],['UseList','Entry','uses'],['UseList','DropRule','implements']]],
related:['rate-limiter','logging-library'],
code:{cls:'Cache',about:'Keeps the entries that were used last.',setup:['size:int'],methods:[['PUT','put',['key','value']],['GET','get',['key']],['RESIZE','resize',['size:int']],['KEYS','keys',[]]],
text:`The first line has the size of the cache, which is 1 or more. Keys and values are single words.

- \`PUT a red\`: store the value for this key. When the cache has too many entries after that, drop the one that was not used for the longest time. Answer \`OK\`, or \`OK, dropped b\` with the key of the dropped entry.
- \`GET a\`: answer the value, or \`NONE\`.
- \`RESIZE 2\`: change the size to 1 or more. Drop entries until the rest fits, the longest unused first. Answer \`OK\`, or \`OK, dropped b c\` with the keys in this order.
- \`KEYS\`: answer all keys from the newest use to the oldest, or \`EMPTY\`. This is not a use.

A \`PUT\` and a \`GET\` that finds something are uses.

Limits: at most 5,000 commands. \`PUT\` and \`GET\` should not get slower when there are many entries. Try to do it without the order that a ready map in your language may keep, because interviewers ask for the list.`,
examples:[[['2','PUT a red','PUT b blue','GET a','PUT c green','GET b','KEYS','PUT a pink','GET a'],['OK','OK','red','OK, dropped b','NONE','c a','OK','pink']],[['3','KEYS','PUT x 1','PUT y 2','PUT z 3','GET x','RESIZE 1','KEYS','RESIZE 2','PUT q 4'],['EMPTY','OK','OK','OK','1','OK, dropped y z','x','OK','OK']]],
more:[['1','PUT a 1','PUT a 2','PUT b 3','GET a','GET b','RESIZE 5','KEYS'],['1000',...many(2000,i=>`PUT k${i} v${i}`),'GET k999','GET k1000']],
seeds:2,random:r=>['4',...many(220,()=>{const k='k'+r(8);return r.pick([()=>`PUT ${k} v${r(50)}`,()=>`PUT ${k} v${r(50)}`,()=>'GET '+k,()=>'GET '+k,()=>r(3)?'KEYS':'RESIZE '+(1+r(6))])();})],
classes:[class UseList {
  constructor() {
    // Two entries without a key mark the ends, so no link is ever missing.
    this.first = {};
    this.last = {};
    this.first.after = this.last;
    this.last.before = this.first;
  }

  // Puts the entry at the front, as the newest use.
  addFirst(entry) {
    entry.before = this.first;
    entry.after = this.first.after;
    entry.after.before = entry;
    this.first.after = entry;
  }

  // Takes the entry out of the list.
  remove(entry) {
    entry.before.after = entry.after;
    entry.after.before = entry.before;
  }

  oldest() {
    return this.last.before;
  }
},class Cache {
  constructor(size) {
    this.size = size;
    this.entries = new Map(); // key -> entry {key, value, before, after}
    this.uses = new UseList();
  }

  use(entry) {
    this.uses.remove(entry);
    this.uses.addFirst(entry);
  }

  // Drops the oldest entries until the rest fits, and returns the answer.
  shrink() {
    const dropped = [];
    while (this.entries.size > this.size) {
      const entry = this.uses.oldest();
      this.uses.remove(entry);
      this.entries.delete(entry.key);
      dropped.push(entry.key);
    }
    return dropped.length ? `OK, dropped ${dropped.join(' ')}` : 'OK';
  }

  put(key, value) {
    const old = this.entries.get(key);
    if (old) {
      old.value = value;
      this.use(old);
      return 'OK';
    }
    const entry = {key, value};
    this.entries.set(key, entry);
    this.uses.addFirst(entry);
    return this.shrink();
  }

  get(key) {
    const entry = this.entries.get(key);
    if (!entry) return 'NONE';
    this.use(entry);
    return entry.value;
  }

  resize(size) {
    this.size = size;
    return this.shrink();
  }

  keys() {
    const keys = [];
    for (let entry = this.uses.first.after; entry !== this.uses.last; entry = entry.after) keys.push(entry.key);
    return keys.join(' ') || 'EMPTY';
  }
}],hard:['addFirst','remove','shrink']}});

add({id:'college-library',title:'Design a college library',level:'Medium',kind:'Campus',idea:'People, copies, loans and a waiting line',
brief:`A college library lends books to students. It has several copies of popular books, and students wait for them. Who brings a book back late pays a fine.

The library works with paper cards today. Design the classes for a small program at the desk. The search for books and the login are not part of the task.`,
asks:[['How long is a loan, and how many books can a student have?','14 days, and 3 books at the same time.'],['What happens when a copy comes back and somebody waits?','The copy is kept for the first student in the line. Nobody else can take it.'],['How does a fine work?','2 rupees for each day after the last day. A student with an open fine cannot borrow.'],['Can a student wait for a book and have two others?','Yes. Waiting does not count as a loan.']],
hints:['A book and a copy of a book are two different things.','Every copy is in one of three places: on the shelf, with a student, or kept for a student.','Write the checks before a loan in a fixed order, so that the answer is always clear.','A copy can become free in two ways: it comes back, or it is new. Use one method for both.'],
checks:{Rules:['A copy that comes back goes to the line first, and not to the shelf.','You listed the reasons to refuse a loan, in an order.'],Objects:['Title and copies are not the same object.','The loan has the last day, and not the student or the book.'],Patterns:['You can say who tells the next student, for example with the observer pattern.'],Concurrency:['Two desks cannot lend the last copy twice.'],Extensions:['Other limits for teachers need no new checks in the loan.','+A kept copy that nobody collects has a way back.'],Testing:['One test has two students waiting for one copy.','One test returns a book exactly on the last day.']},
answer:{Rules:'Copies on the shelf, on loan and kept always add up to all copies. The shelf is only used when nobody waits. A loan is refused for an unknown book, a second copy of the same book, an open fine, and a fourth book, in this order.',
Objects:'`Book` has the title, the number of copies on the shelf, the waiting line and the students for whom a copy is kept. `Loan` has the student, the book and the last day. `Student` has loans and the open fine. `Library` answers the requests and uses the others.',
Patterns:'When a copy is kept, the library tells listeners, and one of them sends a message. This is the observer pattern, and it keeps mail out of the rules. The limits for students are values in a `LoanPolicy`, which is a small strategy.',
Concurrency:'Everything that changes one book needs the lock of this book, because the shelf and the line change together. A student needs a lock too, for the limit of 3. Always take the lock of the student first, so that two requests never wait for each other.',
Extensions:'Teachers get another `LoanPolicy`. A kept copy gets a last day, and a daily job gives it to the next student. For copies with different conditions, `Copy` becomes a class of its own.',
Testing:'One copy and three students: the first returns it, the third asks for it and still waits, and the second gets it. Return on day 14 without a fine and on day 15 with 2 rupees. Try to borrow with an open fine.'},
diagram:[[['Library','class','books, students\n---\nborrow(student, book, day)\ngiveBack(student, book, day)\npay(student)',1,0],['Book','class','title\non shelf\nwaiting line\nkept for\n---\nhandOn()',2,0],['Loan','class','last day',2,1],['Student','class','name\nopen fine',1,1],['LoanPolicy','interface','days()\nmaximum()\nfine(days late)',0,0],['Listener','interface','copyIsReady(student, book)',0,1]],[['Library','Book','has'],['Library','Student','has'],['Student','Loan','has'],['Loan','Book','uses'],['Library','LoanPolicy','uses'],['Library','Listener','uses']]],
related:['seat-booking','shared-expenses'],
code:{cls:'Library',about:'Lends books and keeps the waiting lines.',setup:[],methods:[['ADD','add',['book','copies:int']],['BORROW','borrow',['student','book','day:int']],['RETURN','giveBack',['student','book','day:int']],['PAY','pay',['student']]],
text:`Days are whole numbers and never go back. Books and students are single words, and a student needs no registration.

- \`ADD atlas 2\`: the library buys 2 copies of this book, which may be new or known. Answer \`OK\`.
- \`BORROW asha atlas 5\`: Asha wants the book on day 5. A loan is for 14 days, so answer \`DUE 19\`.
- \`RETURN asha atlas 19\`: Asha brings it back. Answer \`OK\`, or \`NONE\` when she does not have it. For each day after the due day she gets a fine of 2, so on day 22 answer \`FINE 6\`.
- \`PAY asha\`: she pays all her fines. Answer the money, or \`NOTHING\`.

\`BORROW\` is refused with the first of these that fits: \`UNKNOWN\` for a book that was never added, \`HAS IT\` when she has a copy already, \`BLOCKED\` when she has a fine to pay, and \`LIMIT\` when she has 3 books.

When all copies are lent or kept, she joins the waiting line for the book. Answer \`WAITING 2\` with her place. When she asks again while she waits, she keeps her place and gets the same kind of answer.

When a copy comes back or is new, and students wait, the copy is kept for the first one, who leaves the line. Add this to the answer, such as \`OK, kept for ben\` or \`FINE 6, kept for ben\`. For several new copies, name all students in order: \`OK, kept for ben dev\`. A kept copy stays there until this student borrows the book with \`BORROW\`.

Limits: at most 1,000 commands.`,
examples:[[['ADD atlas 1','BORROW asha atlas 5','BORROW ben atlas 6','BORROW dev atlas 6','BORROW ben atlas 7','RETURN asha atlas 22','BORROW dev atlas 22','BORROW ben atlas 23','BORROW asha atlas 23','PAY asha'],['OK','DUE 19','WAITING 1','WAITING 2','WAITING 1','FINE 6, kept for ben','WAITING 1','DUE 37','BLOCKED','6']],[['BORROW x a 1','ADD a 1','ADD b 1','ADD c 1','ADD d 1','BORROW x a 1','BORROW x a 1','BORROW x b 1','BORROW x c 1','BORROW x d 1','RETURN x a 15','BORROW x d 15','PAY x','RETURN x a 16'],['UNKNOWN','OK','OK','OK','OK','DUE 15','HAS IT','DUE 15','DUE 15','LIMIT','OK','DUE 29','NOTHING','NONE']]],
more:[['ADD a 1','BORROW p a 0','BORROW q a 0','BORROW r a 0','BORROW s a 0','ADD a 2','BORROW s a 1','BORROW r a 1','RETURN p a 1','BORROW q a 1','BORROW s a 1']],
seeds:3,random:r=>{let d=0;return ['ADD a 1','ADD b 2','ADD c 1','ADD d 1',...many(220,()=>{d+=r(3);const s=r.pick(['asha','ben','dev','esha','hari']),b=r.pick(['a','b','c','d']);return r.pick([()=>`BORROW ${s} ${b} ${d}`,()=>`BORROW ${s} ${b} ${d}`,()=>`RETURN ${s} ${b} ${d}`,()=>`RETURN ${s} ${b} ${d}`,()=>r(12)?'PAY '+s:`ADD ${b} 1`])();})];},
classes:[class Book {
  constructor() {
    this.shelf = 0;
    this.loans = new Map(); // student -> last day
    this.waiting = [];
    this.kept = new Set();
  }

  // Free copies go to the waiting line first and then to the shelf. Returns the end of the answer.
  handOn(copies) {
    const lucky = this.waiting.splice(0, copies);
    for (const student of lucky) this.kept.add(student);
    this.shelf += copies - lucky.length;
    return lucky.length ? `, kept for ${lucky.join(' ')}` : '';
  }

  // Takes a copy for this student, or returns false.
  take(student) {
    if (this.kept.delete(student)) return true;
    if (!this.shelf) return false;
    this.shelf--;
    return true;
  }

  // The place of the student in the line. Joins the line when needed.
  wait(student) {
    if (!this.waiting.includes(student)) this.waiting.push(student);
    return this.waiting.indexOf(student) + 1;
  }
},class Library {
  constructor() {
    this.books = new Map();
    this.fines = new Map();
    this.days = 14;
    this.most = 3;
    this.finePerDay = 2;
  }

  loansOf(student) {
    return [...this.books.values()].filter(book => book.loans.has(student)).length;
  }

  add(name, copies) {
    if (!this.books.has(name)) this.books.set(name, new Book());
    return 'OK' + this.books.get(name).handOn(copies);
  }

  borrow(student, name, day) {
    const book = this.books.get(name);
    if (!book) return 'UNKNOWN';
    if (book.loans.has(student)) return 'HAS IT';
    if (this.fines.get(student)) return 'BLOCKED';
    if (this.loansOf(student) >= this.most) return 'LIMIT';
    if (!book.take(student)) return `WAITING ${book.wait(student)}`;
    book.loans.set(student, day + this.days);
    return `DUE ${day + this.days}`;
  }

  giveBack(student, name, day) {
    const book = this.books.get(name);
    if (!book?.loans.has(student)) return 'NONE';
    const fine = Math.max(0, day - book.loans.get(student)) * this.finePerDay;
    book.loans.delete(student);
    if (fine) this.fines.set(student, (this.fines.get(student) || 0) + fine);
    return (fine ? `FINE ${fine}` : 'OK') + book.handOn(1);
  }

  pay(student) {
    const fine = this.fines.get(student);
    this.fines.delete(student);
    return fine || 'NOTHING';
  }
}],hard:['handOn','take','borrow']}});

add({id:'shared-expenses',title:'Design an app for shared expenses',level:'Medium',kind:'Money',idea:'Several ways to split, one way to settle',
brief:`Friends travel together, and each of them pays for something: the hotel, the taxi, the food. At the end they want to know who gives how much to whom.

Not everything is shared equally. Sometimes one person eats more, or two people share one room. Design the classes for such a group. Real payments and other currencies are not part of the task.`,
asks:[['How can an expense be split?','Equally, by exact amounts, or by shares such as 2 to 1. More ways will come.'],['What happens with a rest that cannot be divided?','Nothing gets lost. The first people in the list pay one unit more.'],['Must each debt go back to the person who paid?','No. Fewer payments are better, as long as every balance is right.'],['Can an expense be wrong?','Yes. Exact amounts that do not add up are refused.']],
hints:['Store money as whole numbers of the smallest unit.','For the final payments you only need one number for each person.','All balances together are always zero. Use this as a check.','Each way to split turns an amount and a list into parts. Give them the same interface.'],
checks:{Rules:['All balances add up to zero after every change.','The parts of an expense add up to its amount.'],Objects:['The split and the group are separate classes.','You can say why the balance is stored or calculated.'],Patterns:['Each way to split is a strategy.'],Concurrency:['Two expenses at the same moment both count.','+The balances change together or not at all.'],Extensions:['A split by percent is one new class.','+An expense can be corrected later.'],Testing:['One test splits 100 between 3 people.','One test checks that wrong exact amounts change nothing.']},
answer:{Rules:'Money is a whole number. The parts of an expense add up to its amount, and all balances add up to zero. An expense with wrong parts is refused as a whole.',
Objects:'`Expense` has who paid, the amount and the part of each person. `Split` is an interface that turns an amount and a list into parts; `EqualSplit`, `ExactSplit` and `ShareSplit` keep it. `Group` has the balances and finds the payments at the end.',
Patterns:'The strategy pattern fits the splits, because the ways differ and the rest of the program does not care. The payments at the end are a greedy method: the largest debt goes to the largest credit. This needs at most one payment less than there are people. Finding the smallest number of payments in every case takes far too long for large groups.',
Concurrency:'An expense changes several balances. Put them into one step with a lock for the group, or one transaction in a database. When only expenses are stored and balances are calculated, there is nothing that can disagree.',
Extensions:'A split by percent is a new class. To correct an expense, keep a list of expenses, take the old parts back, and add the new ones.',
Testing:'100 for 3 people gives 34, 33 and 33. Exact amounts of 40 and 50 for an expense of 100 are refused, and all balances stay. After all payments from the final list, every balance is zero.'},
diagram:[[['Group','class','balances by person\nexpenses\n---\nadd(expense)\nbalance(person)\nsettle()',0,0],['Expense','class','paid by\namount\nparts by person',1,0],['Split','interface','parts(amount, list)',1,1],['EqualSplit','class','',0,2],['ExactSplit','class','',1,2],['ShareSplit','class','',2,2],['Payment','class','giver, receiver\namount',0,1]],[['Group','Expense','has'],['Expense','Split','uses'],['EqualSplit','Split','implements'],['ExactSplit','Split','implements'],['ShareSplit','Split','implements'],['Group','Payment','uses']]],
related:['college-library','parking-lot'],
code:{cls:'Group',about:'Knows what each person paid and owes.',setup:[],methods:[['ADD','add',['payer','amount:int','kind','people']],['PAY','pay',['giver','receiver','amount:int']],['BALANCE','balance',['person']],['SETTLE','settle',[]]],
text:`All amounts are whole numbers. An expense has the person who paid, the amount, the way to split it, and a list without spaces.

- \`ADD asha 100 equal asha,ben,dev\`: everybody in the list has the same part.
- \`ADD asha 100 exact ben:60,dev:40\`: each part is given.
- \`ADD asha 100 shares ben:2,dev:1\`: the parts have this relation to each other.

Answer the part of each person in the order of the list, such as \`asha 34, ben 33, dev 33\`. For \`equal\` and \`shares\`, round every part down first. Then give the rest away one by one, starting with the first person in the list. When the parts of \`exact\` do not add up to the amount, answer \`BAD SPLIT\` and change nothing.

- \`PAY ben asha 30\`: Ben gives Asha 30. Answer \`OK\`.
- \`BALANCE asha\`: answer what Asha gets back in total. The number is negative when she owes money, and \`0\` for an unknown person.
- \`SETTLE\`: answer payments that make every balance zero, without making them. The person who owes most pays the person who gets most, as much as possible for both. Then look again at what is left. For equal amounts, take the first name in the alphabet. Answer such as \`dev asha 40, ben asha 33\`, or \`EVEN\` when there is nothing to pay.

Limits: at most 500 commands, 20 people and amounts up to 100,000. A person is in a list only once, and shares are from 1 to 100.`,
examples:[[['ADD asha 100 equal asha,ben,dev','BALANCE asha','BALANCE ben','ADD ben 50 shares dev:3,ben:2','SETTLE','PAY dev asha 60','BALANCE dev','SETTLE'],['asha 34, ben 33, dev 33','66','-33','dev 30, ben 20','dev asha 63, ben asha 3','OK','-3','ben asha 3, dev asha 3']],[['SETTLE','ADD x 10 exact y:4,z:5','BALANCE x','ADD x 10 exact y:4,z:6','ADD y 7 shares x:1,z:1,y:1','SETTLE'],['EVEN','BAD SPLIT','0','y 4, z 6','x 3, z 2, y 2','z x 7, z y 1']]],
more:[['ADD a 1 equal a,b,c','ADD b 2 equal c,b,a','ADD c 5 shares a:100,b:100,c:100','SETTLE','PAY a b 50','SETTLE']],
seeds:3,random:r=>{const all=['asha','ben','chitra','dev','esha'];const some=()=>{const n=all.filter(()=>r(2));return n.length?n:[r.pick(all)];};return many(130,()=>r.pick([()=>`ADD ${r.pick(all)} ${1+r(900)} equal ${some().join()}`,()=>`ADD ${r.pick(all)} ${1+r(900)} shares ${some().map(n=>n+':'+(1+r(5))).join()}`,()=>{const s=some().map(n=>[n,1+r(200)]);return `ADD ${r.pick(all)} ${s.reduce((a,x)=>a+x[1],0)+(r(4)?0:1)} exact ${s.map(x=>x.join(':')).join()}`;},()=>`PAY ${all[r(2)]} ${all[2+r(3)]} ${1+r(200)}`,()=>'BALANCE '+r.pick(all),()=>'SETTLE'])());},
classes:[class Splits {
  // Divides the amount by weights. The rest goes to the first people, one unit each.
  byWeight(amount, weights) {
    const sum = weights.reduce((total, weight) => total + weight, 0);
    const parts = weights.map(weight => Math.floor(amount * weight / sum));
    let rest = amount - parts.reduce((total, part) => total + part, 0);
    for (let i = 0; rest > 0; i++, rest--) parts[i]++;
    return parts;
  }

  equal(amount, numbers) {
    return this.byWeight(amount, numbers.map(() => 1));
  }

  shares(amount, numbers) {
    return this.byWeight(amount, numbers);
  }

  // Returns null when the parts do not add up.
  exact(amount, numbers) {
    return numbers.reduce((total, part) => total + part, 0) === amount ? numbers : null;
  }
},class Group {
  constructor() {
    this.balances = new Map();
    this.splits = new Splits();
  }

  change(person, amount) {
    this.balances.set(person, this.balance(person) + amount);
  }

  balance(person) {
    return this.balances.get(person) || 0;
  }

  add(payer, amount, kind, people) {
    const list = people.split(',').map(entry => entry.split(':'));
    const parts = this.splits[kind](amount, list.map(([, number]) => Number(number)));
    if (!parts) return 'BAD SPLIT';
    this.change(payer, amount);
    list.forEach(([name], i) => this.change(name, -parts[i]));
    return list.map(([name], i) => `${name} ${parts[i]}`).join(', ');
  }

  pay(giver, receiver, amount) {
    this.change(giver, amount);
    this.change(receiver, -amount);
    return 'OK';
  }

  // Works on a copy of the balances: the largest debt goes to the largest credit until all are zero.
  settle() {
    const left = new Map([...this.balances].sort((a, b) => (a[0] < b[0] ? -1 : 1))), payments = [];
    for (;;) {
      let giver = null, receiver = null;
      for (const [name, amount] of left) {
        if (amount < 0 && (!giver || amount < left.get(giver))) giver = name;
        if (amount > 0 && (!receiver || amount > left.get(receiver))) receiver = name;
      }
      if (!giver) return payments.join(', ') || 'EVEN';
      const amount = Math.min(-left.get(giver), left.get(receiver));
      left.set(giver, left.get(giver) + amount);
      left.set(receiver, left.get(receiver) - amount);
      payments.push(`${giver} ${receiver} ${amount}`);
    }
  }
}],hard:['byWeight','settle']}});

add({id:'rate-limiter',title:'Design a rate limiter',level:'Medium',kind:'Infrastructure',idea:'Counting time without a clock that ticks',
brief:`A weather company sells an interface over the internet. Free users may ask a little, and paying users may ask a lot. A user who sends too much gets an answer that says when to try again.

Short bursts are fine, because a page often asks several things at once. Design the part that says yes or no to each request. Several servers and the payment of plans are only for the talk about later changes.`,
asks:[['What exactly is the limit?','Each plan has a bucket with a number of tokens and a number of new tokens for each second. A request takes one or more tokens.'],['Can a user save tokens for a long time?','Only until the bucket is full.'],['What happens to a refused request?','It takes nothing. The answer tells after how many seconds it would work.'],['Can a user change the plan?','Yes. The tokens stay, but never more than the new bucket can hold.']],
hints:['You do not need a timer that fills the buckets.','Store the tokens and the time when you last counted them.','When a request arrives, first add what came in since that time, but not above the limit.','For the waiting time, divide the missing tokens by the speed and round up.'],
checks:{Rules:['A bucket never has more tokens than it can hold.','A refused request does not make the user wait longer.'],Objects:['The plan and the bucket of a user are two classes.','The time comes in from outside, so tests need no waiting.'],Patterns:['Another way to count can take the place of the bucket.'],Concurrency:['Two requests of one user cannot both take the last token.','+You compared one shared store with a bucket on each server.'],Extensions:['You can say what happens to buckets of users who never come back.'],Testing:['One test sends a request at the exact second when it works again.','One test changes to a smaller plan.']},
answer:{Rules:'The tokens are between zero and the size of the bucket. A request takes all its tokens or none. A request for more tokens than the bucket can hold never works, and the answer says so.',
Objects:'`Plan` has the size and the speed. `Bucket` has the tokens, the last time and a link to the plan. `Limiter` finds the bucket of a user. The time is a value in each call.',
Patterns:'`Bucket` can stand behind an interface with one method, so that a fixed window or a sliding window is another strategy. A fixed window is simpler, but it lets twice the limit through at the border of two windows. A sliding window is exact, but it stores every request.',
Concurrency:'Filling and taking must be one step, with a lock for each bucket. Different users never wait for each other. With several servers, keep the buckets in one shared store that can do this step at once, or give each server a part of the limit and accept a small error.',
Extensions:'A bucket that would be full again is the same as a new one. A job can delete it, or a cache drops it. Limits for each address are one more bucket, and a request must pass both.',
Testing:'Empty the bucket, ask again one second too early and then at the right second. Send refused requests in between, and expect the same waiting time. Change from a large plan to a small one and check the tokens.'},
diagram:[[['Limiter','class','plans, buckets\n---\ncall(user, cost, time)\nsetPlan(user, plan, time)',0,0],['Rule','interface','take(cost, time)',1,0],['Bucket','class','tokens\nlast time\n---\nfill(time)\ntake(cost, time)\nwait(cost)',1,1],['Plan','class','name\nsize\ntokens per second',0,1],['SlidingWindow','class','times of requests',2,1]],[['Limiter','Rule','has'],['Bucket','Rule','implements'],['SlidingWindow','Rule','implements'],['Bucket','Plan','uses'],['Limiter','Plan','has']]],
related:['lru-cache','logging-library'],
code:{cls:'Limiter',about:'Says yes or no to requests.',setup:[],methods:[['PLAN','plan',['name','size:int','speed:int']],['USER','user',['name','plan','time:int']],['CALL','call',['user','cost:int','time:int']]],
text:`Times are whole seconds and never go back.

- \`PLAN free 10 2\`: a plan with a bucket for 10 tokens that gets 2 new tokens every second. Answer \`OK\`, or \`EXISTS\` when the name is used already.
- \`USER asha free 0\`: Asha has this plan from second 0. A new user starts with a full bucket. For a known user, first add the tokens of the old plan up to this second. Then she keeps her tokens, but not more than the new bucket can hold. Answer the tokens she has now, or \`NO PLAN\` when there is no such plan.
- \`CALL asha 3 5\`: a request at second 5 that costs 3 tokens. When she has enough, take them and answer \`OK 7\` with the tokens that are left.

A request that is not allowed takes nothing. Answer \`WAIT 2\` with the smallest number of seconds after which the same request would work, if nothing else happens. Answer \`TOO BIG\` when it costs more than the whole bucket, and \`UNKNOWN\` for an unknown user.

Tokens arrive at whole seconds, and a bucket never holds more than its size.

Limits: at most 1,000 commands. Sizes, speeds and costs are from 1 to 1,000, and times go up to 1,000,000.`,
examples:[[['PLAN free 10 2','USER asha free 0','CALL asha 9 0','CALL asha 4 0','CALL asha 4 1','CALL asha 4 2','CALL asha 11 9','CALL ben 1 9'],['OK','10','OK 1','WAIT 2','WAIT 1','OK 1','TOO BIG','UNKNOWN']],[['PLAN a 100 10','PLAN b 5 1','PLAN a 1 1','USER x b 0','CALL x 5 0','USER x a 3','CALL x 20 4','CALL x 1 100','USER x b 100','USER x c 100'],['OK','OK','EXISTS','5','OK 0','3','WAIT 1','OK 99','5','NO PLAN']]],
more:[['PLAN p 7 3','USER u p 1000000','CALL u 7 1000000','CALL u 7 1000000','CALL u 6 1000000','CALL u 1 1000000'],['PLAN p 5 1','USER u p 0','CALL u 5 0','CALL u 3 2','CALL u 3 3','CALL u 5 3']],
seeds:3,random:r=>{let t=0;return ['PLAN free 10 2','PLAN pro 40 7','PLAN tiny 3 1','USER asha free 0','USER ben pro 0',...many(170,()=>{t+=r.pick([0,0,1,1,2,5]);const u=r.pick(['asha','ben','dev']);return r(10)?`CALL ${u} ${1+r(12)} ${t}`:`USER ${u} ${r.pick(['free','pro','tiny','gone'])} ${t}`;})];},
classes:[class Bucket {
  constructor(plan, time) {
    this.plan = plan; // {size, speed}
    this.tokens = plan.size;
    this.time = time;
  }

  // Adds the tokens that arrived since the last call.
  fill(time) {
    this.tokens = Math.min(this.plan.size, this.tokens + (time - this.time) * this.plan.speed);
    this.time = time;
  }

  change(plan, time) {
    this.fill(time);
    this.plan = plan;
    this.tokens = Math.min(this.tokens, plan.size);
  }

  // Seconds until this many tokens are there. 0 means now.
  wait(cost) {
    return Math.max(0, Math.ceil((cost - this.tokens) / this.plan.speed));
  }
},class Limiter {
  constructor() {
    this.plans = new Map();
    this.buckets = new Map(); // user -> bucket
  }

  plan(name, size, speed) {
    if (this.plans.has(name)) return 'EXISTS';
    this.plans.set(name, {size, speed});
    return 'OK';
  }

  user(name, planName, time) {
    const plan = this.plans.get(planName);
    if (!plan) return 'NO PLAN';
    if (this.buckets.has(name)) this.buckets.get(name).change(plan, time);
    else this.buckets.set(name, new Bucket(plan, time));
    return this.buckets.get(name).tokens;
  }

  call(user, cost, time) {
    const bucket = this.buckets.get(user);
    if (!bucket) return 'UNKNOWN';
    if (cost > bucket.plan.size) return 'TOO BIG';
    bucket.fill(time);
    const seconds = bucket.wait(cost);
    if (seconds) return `WAIT ${seconds}`;
    bucket.tokens -= cost;
    return `OK ${bucket.tokens}`;
  }
}],hard:['fill','wait','call']}});

add({id:'seat-booking',title:'Design seat booking for a theatre',level:'Hard',kind:'Booking',idea:'Holding a seat while somebody pays',
brief:`A small theatre sells its seats online. A visitor chooses seats and then has some minutes to pay. During this time nobody else can take them. When the visitor does not pay, the seats are free again.

Some visitors do not want to choose. They say how many seats they need, and the program finds seats side by side. Design the classes for one show. The payment itself and refunds are not part of the task.`,
asks:[['How long is a seat held?','10 minutes. At the tenth minute it is free again.'],['What if one of several chosen seats is taken?','Then the visitor gets none of them. The answer names the seat.'],['Can a visitor hold seats twice?','Only one hold at a time. After paying, they can start again.'],['Which seats are best when the program chooses?','The row nearest to the stage, and in this row the seats with the smallest numbers.']],
hints:['A seat is free, held or sold. Held also needs a visitor and an end time.','You do not need a job that removes old holds. Compare the time whenever you look at a seat.','Check all chosen seats before you hold the first one.','To find seats side by side, walk along the row and count. A taken seat sets the count back to zero.'],
checks:{Rules:['Several seats are held together or not at all.','It is clear what happens in the exact minute when a hold ends.'],Objects:['The hold is an object with a visitor, seats and an end.','A seat does not know about payment.'],Patterns:['The way to choose seats can be replaced.'],Concurrency:['Two visitors who want the same seat at the same moment: exactly one gets it.','+You compared a lock with a check when saving.'],Extensions:['+Paying can finish after the hold has ended, and you have an answer to that.','Prices for rows have a place in your design.'],Testing:['One test asks for a seat one minute before and exactly at the end of a hold.','One test finds a gap that is exactly large enough.']},
answer:{Rules:'A seat is sold at most once. A hold has all its seats or does not exist. A hold ends at its end time, without any action. A visitor has at most one hold that is still running.',
Objects:'`Show` has the rows and answers the requests. `Hold` has the visitor, the seats and the end time. `Seat` has its row and number and points to a hold or a sale. `SeatFinder` chooses seats for a group. The time comes in with each request.',
Patterns:'`SeatFinder` is a strategy: nearest to the stage today, in the middle of the row tomorrow. The states of a seat are so simple that a class for each of them would only hide the rule.',
Concurrency:'The check of the seats and the hold must be one step. In one program, a lock for the show does it, because one show has few requests. In a database, update all seats that are still free in one transaction, and count the changed rows. When there are fewer than wanted, take everything back.',
Extensions:'When a payment finishes too late, try to hold the same seats again, and give the money back when one is gone. Prices go into a price rule that gets a seat. Many shows are many `Show` objects that share the plan of the hall.',
Testing:'Hold a seat at minute 0. At minute 9 another visitor is refused, and at minute 10 they get it. Choose three seats of which the last one is taken, and check that the first two are still free. Find 3 seats in a row with gaps of 2 and 3.'},
diagram:[[['Show','class','rows\nholds by visitor\n---\nhold(visitor, seats, time)\nfind(visitor, count, time)\nconfirm(visitor, time)',0,0],['Hold','class','visitor\nend time',1,0],['Seat','class','row, number\nsold\n---\nisFree(time)',1,1],['SeatFinder','interface','choose(rows, count, time)',0,1],['NearestToStage','class','',0,2],['SeatState','enum','free\nheld\nsold',2,1]],[['Show','Hold','has'],['Hold','Seat','uses'],['Show','Seat','has'],['Show','SeatFinder','uses'],['NearestToStage','SeatFinder','implements'],['Seat','SeatState','uses']]],
related:['college-library','parking-lot'],
code:{cls:'Show',about:'Holds and sells the seats of one show.',setup:['rows:int','seats:int'],methods:[['HOLD','hold',['visitor','list','time:int']],['FIND','find',['visitor','count:int','time:int']],['CONFIRM','confirm',['visitor','time:int']],['RELEASE','release',['visitor','time:int']],['FREE','free',['time:int']]],
text:`The first line has the number of rows and the number of seats in each row. Row \`A\` is nearest to the stage, then come \`B\`, \`C\` and so on. Seats have numbers from 1, so \`B3\` is the third seat in the second row. Times are whole minutes and never go back.

- \`HOLD asha A1,A2 5\`: Asha chooses seats at minute 5. Hold all of them for 10 minutes and answer \`UNTIL 15\`. When a seat is held or sold, hold nothing and answer \`TAKEN A2\` with the first such seat in her list.
- \`FIND asha 3 5\`: hold 3 free seats side by side in one row. Take the row nearest to the stage that has them, and in it the smallest numbers. Answer such as \`B2 B3 B4 UNTIL 15\`, or \`NONE\` when no row has them.
- \`CONFIRM asha 9\`: she has paid. Her seats are sold. Answer \`SOLD A1 A2\` in the order in which she got them.
- \`RELEASE asha 9\`: she gives the seats back. Answer \`OK\`.
- \`FREE 9\`: answer the number of seats that are neither held nor sold.

A hold until minute 15 still counts at minute 14, but not at minute 15. While her hold counts, \`HOLD\` and \`FIND\` answer \`HAS HOLD\` and change nothing. When she has no hold that counts, \`CONFIRM\` and \`RELEASE\` answer \`NO HOLD\`.

Limits: at most 26 rows with 50 seats each, and at most 1,000 commands. All seats in a list exist and are different.`,
examples:[[['2 4','HOLD asha A2,A3 0','HOLD ben B1,A3 5','FIND ben 2 5','CONFIRM asha 9','FREE 9','HOLD dev B1 14','HOLD dev B1 15','CONFIRM ben 15'],['UNTIL 10','TAKEN A3','B1 B2 UNTIL 15','SOLD A2 A3','4','TAKEN B1','UNTIL 25','NO HOLD']],[['1 5','HOLD x A3 0','FIND y 3 1','FIND y 2 1','HOLD y A5 2','RELEASE y 3','RELEASE y 3','FIND z 3 10','FREE 10'],['UNTIL 10','NONE','A1 A2 UNTIL 11','HAS HOLD','OK','NO HOLD','A1 A2 A3 UNTIL 20','2']]],
more:[['1 3','HOLD a A3,A1 0','CONFIRM a 1','HOLD a A2 1','CONFIRM a 11','HOLD b A2 11','CONFIRM b 20','FREE 40','FIND a 1 40'],['2 3','HOLD a A1 0','HOLD b A3 4','FIND c 3 10','FIND d 3 10','FIND e 2 14']],
seeds:4,random:r=>{let t=0;return ['3 7',...many(110,()=>{t+=r(4);const v=r.pick(['asha','ben','dev','esha','hari','gita']),seat=()=>'ABC'[r(3)]+(1+r(7));return r.pick([()=>`HOLD ${v} ${[...new Set(many(1+r(3),seat))].join()} ${t}`,()=>`HOLD ${v} ${[...new Set(many(1+r(2),seat))].join()} ${t}`,()=>`FIND ${v} ${1+r(5)} ${t}`,()=>r(4)?'FREE '+t:`CONFIRM ${v} ${t}`,()=>`RELEASE ${v} ${t}`])();})];},
classes:[class Seat {
  constructor(name) {
    this.name = name;
    this.sold = false;
    this.hold = null;
  }

  isFree(time) {
    return !this.sold && !(this.hold && time < this.hold.end);
  }
},class NearestToStage {
  // The first group of free seats side by side, or null.
  choose(rows, count, time) {
    for (const row of rows) {
      let run = [];
      for (const seat of row) {
        run = seat.isFree(time) ? [...run, seat] : [];
        if (run.length === count) return run;
      }
    }
    return null;
  }
},class Show {
  constructor(rows, seats) {
    this.rows = Array.from({length: rows}, (_, row) =>
      Array.from({length: seats}, (_, i) => new Seat(String.fromCharCode(65 + row) + (i + 1))));
    this.byName = new Map(this.rows.flat().map(seat => [seat.name, seat]));
    this.holds = new Map(); // visitor -> hold {seats, end}
    this.finder = new NearestToStage();
    this.minutes = 10;
  }

  // The hold of this visitor, when it still counts.
  current(visitor, time) {
    const hold = this.holds.get(visitor);
    return hold && time < hold.end ? hold : null;
  }

  // Holds these free seats and returns the end time.
  start(visitor, seats, time) {
    const hold = {seats, end: time + this.minutes};
    for (const seat of seats) seat.hold = hold;
    this.holds.set(visitor, hold);
    return hold.end;
  }

  // Ends the hold and returns its seats, or null.
  finish(visitor, time) {
    const hold = this.current(visitor, time);
    if (!hold) return null;
    this.holds.delete(visitor);
    for (const seat of hold.seats) seat.hold = null;
    return hold.seats;
  }

  hold(visitor, list, time) {
    if (this.current(visitor, time)) return 'HAS HOLD';
    const seats = list.split(',').map(name => this.byName.get(name));
    const taken = seats.find(seat => !seat.isFree(time));
    return taken ? `TAKEN ${taken.name}` : `UNTIL ${this.start(visitor, seats, time)}`;
  }

  find(visitor, count, time) {
    if (this.current(visitor, time)) return 'HAS HOLD';
    const seats = this.finder.choose(this.rows, count, time);
    if (!seats) return 'NONE';
    return `${seats.map(seat => seat.name).join(' ')} UNTIL ${this.start(visitor, seats, time)}`;
  }

  confirm(visitor, time) {
    const seats = this.finish(visitor, time);
    if (!seats) return 'NO HOLD';
    for (const seat of seats) seat.sold = true;
    return `SOLD ${seats.map(seat => seat.name).join(' ')}`;
  }

  release(visitor, time) {
    return this.finish(visitor, time) ? 'OK' : 'NO HOLD';
  }

  free(time) {
    return this.rows.flat().filter(seat => seat.isFree(time)).length;
  }
}],hard:['isFree','choose','hold']}});

add({id:'elevator-control',title:'Design an elevator system',level:'Hard',kind:'Machines and places',idea:'Several machines that share the work',also:'Lift control',
brief:`An office tower has several lifts. People press a button on their floor, and one lift comes. Inside, they choose where to go. Nobody likes to wait, and nobody likes a lift that goes up and down without a plan.

Design the classes that control the lifts. Doors that do not close, the weight of people and the fire alarm are not part of the task.`,
asks:[['Does the button on the floor have a direction?','No, there is one button. The lift stops there on its way.'],['In which order does a lift visit its floors?','It goes on in its direction as long as there are stops ahead, and then it turns around.'],['Which lift comes?','The one that opens its doors on that floor first, if no more stops are added.'],['How do you test this without real lifts?','The control works in steps. In one step, a lift moves by one floor or opens its doors.']],
hints:['Separate two questions: which lift gets a call, and where one lift goes next.','For one lift, a set of stops, a floor and a direction are enough.','To compare lifts, let a copy of each one run until it opens on the wanted floor, and count the steps.','A lift without stops forgets its direction. Decide what it does with the next stop, also when two are equally near.'],
checks:{Rules:['A lift only turns around when nothing is ahead of it.','A floor is one stop, however many people press the button.'],Objects:['One class for a lift and one for the group.','The choice of the lift is not inside the lift.'],Patterns:['The choice of the lift is a strategy.','+You know when a state for each lift is useful.'],Concurrency:['Buttons can be pressed while a step runs.'],Extensions:['A button for each direction changes only a few places.','+Lifts that stop only on some floors fit in.'],Testing:['One test has stops above and below a moving lift.','One test has two lifts with equal steps.']},
answer:{Rules:'Every stop is reached at some time, because a lift goes on in its direction until nothing is ahead and then turns. In one step, a lift does one thing: it opens, moves or stands still. A call belongs to exactly one lift.',
Objects:'`Lift` has a floor, a direction and a set of stops, and it knows its next step. `Building` has the lifts and gives a call to one of them. `Dispatcher` is the interface for this choice, and `FewestSteps` keeps it.',
Patterns:'The dispatcher is a strategy, because an office in the morning and a hotel at night need different rules. A lift with doors that can be blocked and an emergency stop would get the state pattern. With three simple states, a direction is enough.',
Concurrency:'Buttons put their events into a queue, and the control reads the queue between two steps. So the stops never change in the middle of a step. When the lifts run in several threads, each one has its own queue.',
Extensions:'With a direction on the floor button, a stop becomes a floor with a wish, and the lift skips floors with the other wish. Lifts for some floors only need a test in the dispatcher.',
Testing:'A lift on its way up gets a stop below and one above: the upper one comes first. A second call for the same floor adds no stop. Two lifts with the same number of steps: the smaller number goes.'},
diagram:[[['Building','class','lifts\n---\ncall(floor)\nride(lift, floor)\nstep()',0,0],['Lift','class','floor\ndirection\nstops\n---\nadd(floor)\nstep()\nstepsTo(floor)',1,0],['Dispatcher','interface','choose(lifts, floor)',0,1],['FewestSteps','class','',0,2],['Direction','enum','up\ndown\nnone',1,1]],[['Building','Lift','has'],['Building','Dispatcher','uses'],['FewestSteps','Dispatcher','implements'],['Dispatcher','Lift','uses'],['Lift','Direction','uses']]],
related:['parking-lot','vending-machine'],
code:{cls:'Building',about:'Controls all lifts of a building.',setup:['floors:int','count:int'],methods:[['CALL','call',['floor:int']],['RIDE','ride',['lift:int','floor:int']],['STEP','step',[]]],
text:`The first line has the number of floors and the number of lifts. Floors go from 0 up, and lifts have numbers from 1. At the start, all lifts stand on floor 0 without a direction.

- \`CALL 4\`: somebody on floor 4 needs a lift. Choose the lift that would open its doors on this floor after the fewest steps, if this stop is added and no others come later. When lifts are equal, take the smaller number. The floor becomes a stop of this lift. Answer the number of the lift.
- \`RIDE 2 7\`: somebody inside lift 2 wants to go to floor 7. The floor becomes a stop of this lift. Answer \`OK\`.
- \`STEP\`: every lift does one thing. Answer the lifts in order with a space between them, such as \`3^ 0- 5* 2v\`.

A floor that is a stop already is not added again. In a \`STEP\`, a lift does the first thing that fits:

- Its floor is a stop: it opens. The stop is done, and the direction stays. Show \`*\` after the floor.
- It has no stops: it stands still and has no direction from now on. Show \`-\`.
- It has a direction and stops ahead in this direction: it moves one floor on.
- It has a direction but no stops ahead: it turns around and moves one floor in the new direction.
- It has no direction: it moves one floor towards the nearest stop. When a stop above and one below are equally near, it goes up.

After a move, show the new floor with \`^\` for up or \`v\` for down.

Limits: at most 60 floors, 8 lifts and 500 commands.`,
examples:[[['10 2','CALL 2','STEP','CALL 1','RIDE 1 0','STEP','STEP','STEP','STEP','STEP','STEP'],['1','1^ 0-','1','OK','1* 0-','2^ 0-','2* 0-','1v 0-','0v 0-','0* 0-']],[['8 2','RIDE 1 5','RIDE 2 3','STEP','CALL 0','CALL 5','STEP','STEP','STEP','STEP'],['OK','OK','1^ 1^','2','1','2^ 2^','3^ 3^','4^ 3*','5^ 2v']]],
more:[['5 1','STEP','CALL 0','STEP','CALL 2','STEP','STEP','STEP','STEP','CALL 4','CALL 0','STEP','CALL 2','STEP','STEP','STEP','STEP','STEP','STEP','STEP'],['3 3','CALL 2','CALL 2','CALL 1','STEP','CALL 1','STEP','STEP']],
seeds:4,random:r=>['12 3',...many(130,()=>r.pick([()=>'CALL '+r(12),()=>`RIDE ${1+r(3)} ${r(12)}`,()=>'STEP',()=>'STEP',()=>'STEP',()=>'STEP',()=>'STEP'])())],
classes:[class Lift {
  constructor(floor = 0, direction = 0, stops = []) {
    this.floor = floor;
    this.direction = direction; // 1 is up, -1 is down, 0 is none
    this.stops = new Set(stops);
  }

  add(floor) {
    this.stops.add(floor);
  }

  // The direction for the next move. There is at least one stop, and none on this floor.
  nextDirection() {
    const stops = [...this.stops];
    if (this.direction) return stops.some(stop => (stop - this.floor) * this.direction > 0) ? this.direction : -this.direction;
    const near = Math.min(...stops.map(stop => Math.abs(stop - this.floor)));
    return this.stops.has(this.floor + near) ? 1 : -1;
  }

  // Does one step and returns the sign to show.
  step() {
    if (this.stops.delete(this.floor)) return '*';
    if (!this.stops.size) {
      this.direction = 0;
      return '-';
    }
    this.direction = this.nextDirection();
    this.floor += this.direction;
    return this.direction > 0 ? '^' : 'v';
  }

  // Lets a copy run until it opens on this floor.
  stepsTo(floor) {
    const copy = new Lift(this.floor, this.direction, [...this.stops, floor]);
    let steps = 0;
    while (copy.stops.has(floor)) {
      copy.step();
      steps++;
    }
    return steps;
  }
},class FewestSteps {
  choose(lifts, floor) {
    const steps = lifts.map(lift => lift.stepsTo(floor));
    return steps.indexOf(Math.min(...steps));
  }
},class Building {
  constructor(floors, count) {
    this.lifts = Array.from({length: count}, () => new Lift());
    this.dispatcher = new FewestSteps();
  }

  call(floor) {
    const chosen = this.dispatcher.choose(this.lifts, floor);
    this.lifts[chosen].add(floor);
    return chosen + 1;
  }

  ride(lift, floor) {
    this.lifts[lift - 1].add(floor);
    return 'OK';
  }

  step() {
    return this.lifts.map(lift => {
      const sign = lift.step();
      return lift.floor + sign;
    }).join(' ');
  }
}],hard:['nextDirection','stepsTo']}});

// Takes the body out of a method and leaves its head and the comment above it.
function blank(source,name){
  const next=source.replace(new RegExp(`(\\n  ${name}\\([^\\n]*\\) \\{\\n)[\\s\\S]*?\\n  \\}(?=\\n)`),(_,head)=>`${head}    // Write this method.\n    throw new Error('${name} is not written yet');\n  }`);
  if(next===source)throw new Error(`No method ${name}`);return next;
}
const minutes={Easy:30,Medium:40,Hard:50},build={Easy:[10,45],Medium:[25,60],Hard:[50,80]},hard={Easy:[5,15],Medium:[10,20],Hard:[20,20]};
const programs=new Map(list.map(({id,code:c})=>[id,jsSolve({cls:c.cls,about:c.about,setup:c.setup,methods:c.methods})+'\n'+c.classes.map(x=>x.toString()+'\n').join('\n')]));
export const lldBank=list.map(({code,...p})=>({...p,minutes:minutes[p.level],program:programs.get(p.id),hardMethods:code.hard,codeIds:{build:`lld-${p.id}`,hard:`lld-${p.id}-hard`}}));
// The two programs of each design are ordinary Code Quest problems, so the editor, runs and submissions work the same.
export const lldCode=list.flatMap((p,n)=>{
  const c=p.code,spec={cls:c.cls,about:c.about,setup:c.setup,methods:c.methods},program=programs.get(p.id),solve=new Function(program+'\nreturn solve;')();
  const hidden=[...c.more,...many(c.seeds,k=>c.random(random(7000+n*50+k)))];
  const tests=[...c.examples.map(([input,expected])=>({args:[input],expected,hidden:false})),...hidden.map(input=>({args:[input],expected:solve([...input]),hidden:true}))];
  const base={category:'Low-level design',language:'javascript',topic:p.kind,level:p.level,solution:program,tests},name=p.title.replace(/^Design /,'');
  const heads=c.hard.map(x=>'`'+x+'`');
  return [{...base,id:`lld-${p.id}`,title:`${p.title}: the whole program`,points:build[p.level][0],minutes:build[p.level][1],description:c.text,hint:p.hints[1],starter:jsStarter(spec),design:JSON.stringify(spec)},
    {...base,id:`lld-${p.id}-hard`,title:`${p.title}: the hard part`,points:hard[p.level][0],minutes:hard[p.level][1],description:`The program for ${name.replace(/^(a|an|the) /,x=>x)} is there, but some methods are empty: ${heads.slice(0,-1).join(', ')} and ${heads.at(-1)}. Read the other classes first, and then write these methods. The task of the whole program follows.\n\n${c.text}`,hint:p.hints[2],starter:c.hard.reduce(blank,program),design:JSON.stringify({...spec,jsOnly:true})}];
});
