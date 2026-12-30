// Second batch: well-known interview problems, explained in DriveReady's own words with our own solutions.
export const bank2=[];
const add=(id,title,topic,level,description,hint,inputs,solve)=>bank2.push({id,title,topic,level,description,hint,inputs,solve});
add('repeat-check','Any repeats?','Arrays','Easy','Return true if any number occurs at least twice in the list.','A set tells you at once whether you have met a number before.',
[[[4,7,4]],[[1,2,3]],[[]],[[0,0]],[[-1,1]]],
function solve(numbers) {
  return new Set(numbers).size !== numbers.length;
});
add('buy-low-sell-high','One trade','Arrays','Easy','Each number is a share price on one day. Buy on one day and sell on a later day. Return the greatest profit, or 0 if no trade makes money.','Remember the lowest price so far.',
[[[7,2,5,1,6]],[[5,4,3]],[[3]],[[]],[[1,9,2,12]]],
function solve(prices) {
  let low = Infinity, best = 0;
  for (const p of prices) {
    low = Math.min(low, p);
    best = Math.max(best, p - low);
  }
  return best;
});
add('trade-every-day','As many trades as you like','Arrays','Medium','Each number is a share price on one day. You may trade many times but can hold only one share at once. Return the greatest total profit.','Every rise from one day to the next can be collected.',
[[[7,1,5,3,6,4]],[[1,2,3]],[[3,2,1]],[[]],[[2,2,5]]],
function solve(prices) {
  let profit = 0;
  for (let i = 1; i < prices.length; i++) profit += Math.max(0, prices[i] - prices[i - 1]);
  return profit;
});
add('more-than-half','More than half','Arrays','Easy','One number fills more than half of the positions. Return it. Try to use constant extra space.','Let different numbers cancel each other out. The majority survives.',
[[[2,2,1]],[[5]],[[3,1,3,3,2]],[[4,4]],[[-1,-1,7]]],
function solve(numbers) {
  let answer = 0, votes = 0;
  for (const n of numbers) {
    if (votes === 0) answer = n;
    votes += n === answer ? 1 : -1;
  }
  return answer;
});
add('zeroes-last','Push zeroes to the end','Arrays','Easy','Return the numbers with every zero moved to the end. The other numbers keep their order.','Write the non-zero numbers first, then fill up with zeroes.',
[[[0,1,0,3,12]],[[0]],[[1,2]],[[]],[[0,0,5]]],
function solve(numbers) {
  const out = numbers.filter(n => n !== 0);
  while (out.length < numbers.length) out.push(0);
  return out;
});
add('lone-number','The one without a partner','Bit manipulation','Easy','Every number appears exactly twice, except one that appears once. Return that one. Try to use constant extra space.','XOR of a number with itself is 0.',
[[[4,1,2,1,2]],[[7]],[[-3,5,5]],[[0,9,0]],[[1,1,2,2,3]]],
function solve(numbers) {
  return numbers.reduce((a, b) => a ^ b, 0);
});
add('absent-number','Who is absent?','Bit manipulation','Easy','The list holds n different numbers taken from 0 to n. Return the one number in that range that is not in the list.','Compare the expected total with the real total.',
[[[3,0,1]],[[0]],[[1]],[[0,1,2]],[[2,0,3,4]]],
function solve(numbers) {
  const n = numbers.length;
  return (n * (n + 1)) / 2 - numbers.reduce((a, b) => a + b, 0);
});
add('count-ones','Count the ones','Bit manipulation','Easy','Return how many 1 digits the binary form of the non-negative number n has.','n & (n - 1) removes the lowest 1.',
[[11],[0],[128],[2147483647],[255]],
function solve(n) {
  let ones = 0;
  while (n) { n &= n - 1; ones++; }
  return ones;
});
add('ones-up-to','Ones for every number','Bit manipulation','Easy','Return an array where position i holds how many 1 digits the binary form of i has, for i from 0 to n.','The count for i is the count for i / 2, plus its last digit.',
[[5],[0],[2],[8],[15]],
function solve(n) {
  const ones = [0];
  for (let i = 1; i <= n; i++) ones[i] = ones[i >> 1] + (i & 1);
  return ones;
});
add('three-kinds','Sort three kinds','Two pointers','Medium','The list contains only 0, 1 and 2. Return it sorted. Try to do it in a single pass without a library sort.','Keep one border for the zeroes and one for the twos.',
[[[2,0,2,1,1,0]],[[2,0,1]],[[0]],[[]],[[1,1,0,2]]],
function solve(kinds) {
  const a = [...kinds];
  let low = 0, i = 0, high = a.length - 1;
  while (i <= high) {
    if (a[i] === 0) { [a[low], a[i]] = [a[i], a[low]]; low++; i++; }
    else if (a[i] === 2) { [a[high], a[i]] = [a[i], a[high]]; high--; }
    else i++;
  }
  return a;
});
add('sorted-squares','Squares in order','Two pointers','Easy','The numbers are sorted ascending and may be negative. Return their squares sorted ascending in O(n) time.','The largest square is always at one of the two ends.',
[[[-4,-1,0,3,10]],[[-3,-2]],[[]],[[5]],[[-7,-3,2,3,11]]],
function solve(numbers) {
  const out = [];
  let i = 0, j = numbers.length - 1;
  while (i <= j) {
    const left = numbers[i] * numbers[i], right = numbers[j] * numbers[j];
    if (left > right) { out.push(left); i++; }
    else { out.push(right); j--; }
  }
  return out.reverse();
});
add('unique-sorted','Keep one of each','Two pointers','Easy','The list is sorted ascending. Return it with every repeated number kept only once.','Compare each number with the last one you kept.',
[[[1,1,2]],[[0,0,1,1,1,2,2,3]],[[]],[[4]],[[5,5,5]]],
function solve(numbers) {
  const out = [];
  for (const n of numbers) if (out[out.length - 1] !== n) out.push(n);
  return out;
});
add('next-arrangement','Next arrangement','Arrays','Medium','Return the arrangement of the numbers that comes next in dictionary order. If the given one is the last, return the first one, which is ascending.','Find the last place where the numbers rise. Swap there, then reverse the rest.',
[[[1,2,3]],[[3,2,1]],[[1,1,5]],[[1,3,2]],[[2,3,1,3,3]]],
function solve(numbers) {
  const a = [...numbers];
  let i = a.length - 2;
  while (i >= 0 && a[i] >= a[i + 1]) i--;
  if (i >= 0) {
    let j = a.length - 1;
    while (a[j] <= a[i]) j--;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return [...a.slice(0, i + 1), ...a.slice(i + 1).reverse()];
});
add('best-product-run','Strongest product','Dynamic programming','Medium','Return the greatest product of any run of one or more neighbouring numbers. The list has at least one number.','A negative number turns the smallest product into the largest, so track both.',
[[[2,3,-2,4]],[[-2,0,-1]],[[-3]],[[-2,3,-4]],[[2,-5,-2,-4,3]]],
function solve(numbers) {
  let high = numbers[0], low = numbers[0], best = numbers[0];
  for (let i = 1; i < numbers.length; i++) {
    const n = numbers[i], options = [n, n * high, n * low];
    high = Math.max(...options);
    low = Math.min(...options);
    best = Math.max(best, high);
  }
  return best;
});
add('reach-the-end','Can you reach the end?','Greedy','Medium','You stand on the first square. Each number is the longest jump allowed from that square. Return true if you can reach the last square. There is at least one square.','Track the farthest square you can reach so far.',
[[[2,3,1,1,4]],[[3,2,1,0,4]],[[0]],[[1,0,1]],[[2,0,0]]],
function solve(jumps) {
  let far = 0;
  for (let i = 0; i < jumps.length; i++) {
    if (i > far) return false;
    far = Math.max(far, i + jumps[i]);
  }
  return true;
});
add('fewest-jumps','Fewest jumps','Greedy','Medium','Each number is the longest jump allowed from that square. The last square can always be reached. Return the fewest jumps from the first square to the last.','Treat everything reachable with the same number of jumps as one level.',
[[[2,3,1,1,4]],[[1,1,1]],[[0]],[[2,3,0,1,4]],[[5,1,1,1,1,1]]],
function solve(jumps) {
  let count = 0, end = 0, far = 0;
  for (let i = 0; i < jumps.length - 1; i++) {
    far = Math.max(far, i + jumps[i]);
    if (i === end) { count++; end = far; }
  }
  return count;
});
add('fuel-circuit','Round trip on one tank','Greedy','Medium','Stations stand in a circle. Station i gives fuel[i] litres and reaching the next one uses cost[i]. Starting empty, return the first station from which a full circle works, or -1.','If you run dry at station i, no start between your start and i can work.',
[[[1,2,3,4,5],[3,4,5,1,2]],[[2,3,4],[3,4,3]],[[5],[4]],[[3,1,1],[1,2,2]],[[0,4],[2,1]]],
function solve(fuel, cost) {
  let total = 0, tank = 0, start = 0;
  for (let i = 0; i < fuel.length; i++) {
    total += fuel[i] - cost[i];
    tank += fuel[i] - cost[i];
    if (tank < 0) { start = i + 1; tank = 0; }
  }
  return total >= 0 ? start : -1;
});
add('sweet-shares','Fair rewards','Greedy','Hard','Children stand in a row, each with a rating. Everyone gets at least one sweet, and a child rated higher than a neighbour gets more than that neighbour. Return the fewest sweets needed.','Handle left neighbours in one pass and right neighbours in another.',
[[[1,0,2]],[[1,2,2]],[[3]],[[]],[[1,3,4,5,2]]],
function solve(ratings) {
  const sweets = ratings.map(() => 1);
  for (let i = 1; i < ratings.length; i++) if (ratings[i] > ratings[i - 1]) sweets[i] = sweets[i - 1] + 1;
  for (let i = ratings.length - 2; i >= 0; i--) if (ratings[i] > ratings[i + 1]) sweets[i] = Math.max(sweets[i], sweets[i + 1] + 1);
  return sweets.reduce((a, b) => a + b, 0);
});
add('drop-overlaps','Clear the timetable','Greedy','Medium','Each session is [start, end]. Return the fewest sessions to cancel so that no two overlap. Sessions that only touch do not overlap.','Keep the session that ends first.',
[[[[1,2],[2,3],[3,4],[1,3]]],[[[1,2],[1,2],[1,2]]],[[]],[[[1,2],[2,3]]],[[[1,10],[2,3],[4,5]]]],
function solve(sessions) {
  let end = -Infinity, kept = 0;
  for (const [s, e] of [...sessions].sort((a, b) => a[1] - b[1])) if (s >= end) { kept++; end = e; }
  return sessions.length - kept;
});
add('slot-in','Add one booking','Arrays','Medium','Bookings are sorted by start and never overlap. Add the new booking, join everything it overlaps or touches, and return the sorted result.','Copy what ends before it, absorb what meets it, then copy the rest.',
[[[[1,3],[6,9]],[2,5]],[[],[4,8]],[[[1,2],[8,10]],[4,5]],[[[1,2],[3,5],[6,7],[8,10],[12,16]],[4,8]],[[[1,5]],[5,7]]],
function solve(bookings, extra) {
  const before = [], after = [];
  let [start, end] = extra;
  for (const [s, e] of bookings) {
    if (e < start) before.push([s, e]);
    else if (s > end) after.push([s, e]);
    else { start = Math.min(start, s); end = Math.max(end, e); }
  }
  return [...before, [start, end], ...after];
});
add('spiral-read','Read in a spiral','Matrix','Medium','Return the numbers of the grid read in a clockwise spiral, starting at the top left.','Shrink four borders: top, right, bottom and left.',
[[[[1,2,3],[4,5,6],[7,8,9]]],[[[1,2,3,4]]],[[[1],[2]]],[[[5]]],[[[1,2,3,4],[5,6,7,8],[9,10,11,12]]]],
function solve(grid) {
  const out = [];
  let top = 0, bottom = grid.length - 1, left = 0, right = grid[0].length - 1;
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) out.push(grid[top][c]);
    top++;
    for (let r = top; r <= bottom; r++) out.push(grid[r][right]);
    right--;
    if (top <= bottom) for (let c = right; c >= left; c--) out.push(grid[bottom][c]);
    bottom--;
    if (left <= right) for (let r = bottom; r >= top; r--) out.push(grid[r][left]);
    left++;
  }
  return out;
});
add('quarter-turn','Quarter turn','Matrix','Medium','Return the square grid turned 90 degrees clockwise.','The first row becomes the last column.',
[[[[1,2],[3,4]]],[[[7]]],[[[1,2,3],[4,5,6],[7,8,9]]],[[[0,1],[1,0]]]],
function solve(grid) {
  const n = grid.length;
  return grid.map((row, r) => row.map((_, c) => grid[n - 1 - c][r]));
});
add('zero-cross','Zeroes spread','Matrix','Medium','Wherever the grid holds a 0, its whole row and column become 0. Return the new grid. Only the original zeroes spread.','First note the rows and columns to clear, then clear them.',
[[[[1,1,1],[1,0,1],[1,1,1]]],[[[1,2]]],[[[0,1],[1,1]]],[[[0]]],[[[0,1,2,0],[3,4,5,2],[1,3,1,5]]]],
function solve(grid) {
  const rows = new Set(), cols = new Set();
  grid.forEach((row, r) => row.forEach((v, c) => { if (v === 0) { rows.add(r); cols.add(c); } }));
  return grid.map((row, r) => row.map((v, c) => (rows.has(r) || cols.has(c) ? 0 : v)));
});
add('grid-lookup','Search a sorted grid','Binary search','Medium','Each row is sorted, and each row starts above the end of the row before it. Return true if the grid contains target. Use O(log(rows x columns)) time.','Treat the grid as one long sorted list.',
[[[[1,3,5],[10,11,16]],3],[[[1,3,5],[10,11,16]],13],[[[1]],1],[[[1]],2],[[[2,4],[6,8]],8]],
function solve(grid, target) {
  const width = grid[0].length;
  let low = 0, high = grid.length * width - 1;
  while (low <= high) {
    const mid = (low + high) >> 1, v = grid[Math.floor(mid / width)][mid % width];
    if (v === target) return true;
    if (v < target) low = mid + 1;
    else high = mid - 1;
  }
  return false;
});
add('rotated-low','Lowest in a rotated list','Binary search','Medium','A sorted list without repeats was cut once and the parts were swapped. Return its lowest number in O(log n) time. The list is not empty.','Compare the middle with the last number.',
[[[3,4,5,1,2]],[[1,2,3]],[[9]],[[2,1]],[[6,7,0,1,2,4,5]]],
function solve(numbers) {
  let low = 0, high = numbers.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (numbers[mid] > numbers[high]) low = mid + 1;
    else high = mid;
  }
  return numbers[low];
});
add('whole-root','Whole square root','Binary search','Easy','Return the square root of the non-negative number x, rounded down. Do not use a built-in power or root function.','Search for the last number whose square is not above x.',
[[8],[16],[0],[1],[1000000]],
function solve(x) {
  let low = 0, high = x;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if (mid * mid <= x) low = mid;
    else high = mid - 1;
  }
  return low;
});
add('any-peak','First peak','Arrays','Easy','A peak is greater than each neighbour it has. Return the index of the first peak, or -1 if there is none.','The edges have only one neighbour. Treat the missing one as very small.',
[[[1,2,3,1]],[[5]],[[2,2]],[[]],[[9,1,8]]],
function solve(numbers) {
  for (let i = 0; i < numbers.length; i++) {
    const left = i ? numbers[i - 1] : -Infinity, right = i < numbers.length - 1 ? numbers[i + 1] : -Infinity;
    if (numbers[i] > left && numbers[i] > right) return i;
  }
  return -1;
});
add('kth-top','K-th highest score','Heaps and selection','Medium','Return the k-th highest score. Equal scores each take a place. k is between 1 and the number of scores.','Sorting works. A heap of size k does less work on long lists.',
[[[3,2,1,5,6,4],2],[[3,2,3,1,2,4,5,5,6],4],[[1],1],[[2,2],2],[[-1,-5,0],3]],
function solve(scores, k) {
  return [...scores].sort((a, b) => b - a)[k - 1];
});
add('nearest-spots','Closest delivery spots','Heaps and selection','Medium','Each spot is [x, y]. Return the k spots nearest to [0, 0], closest first. Break ties by smaller x, then smaller y.','Compare squared distances. No square root is needed.',
[[[[1,3],[-2,2]],1],[[[3,3],[5,-1],[-2,4]],2],[[[0,0]],1],[[[1,0],[0,1],[-1,0]],2]],
function solve(spots, k) {
  const d = ([x, y]) => x * x + y * y;
  return [...spots].sort((a, b) => d(a) - d(b) || a[0] - b[0] || a[1] - b[1]).slice(0, k);
});
add('stone-clash','Clashing stones','Heaps and selection','Easy','Again and again take the two heaviest stones. Equal ones both vanish; otherwise the difference stays as a new stone. Return the weight of the last stone, or 0 if none is left.','You need the two largest values each time.',
[[[2,7,4,1,8,1]],[[3,3]],[[5]],[[]],[[10,4,2]]],
function solve(stones) {
  const s = [...stones];
  while (s.length > 1) {
    s.sort((a, b) => a - b);
    const rest = s.pop() - s.pop();
    if (rest) s.push(rest);
  }
  return s[0] || 0;
});
add('cool-down','Tasks with a cool-down','Heaps and selection','Medium','Each text is the kind of a task that takes one minute. Two tasks of the same kind need at least gap minutes between them. Return the fewest minutes to finish everything in any order.','The most frequent kind sets the frame. Other tasks fill its holes.',
[[['A','A','A','B','B','B'],2],[['A','B'],3],[['A','A'],0],[[],1],[['A','A','A','B','C','D'],2]],
function solve(tasks, gap) {
  if (!tasks.length) return 0;
  const counts = {};
  for (const t of tasks) counts[t] = (counts[t] || 0) + 1;
  const most = Math.max(...Object.values(counts)), ties = Object.values(counts).filter(c => c === most).length;
  return Math.max(tasks.length, (most - 1) * (gap + 1) + ties);
});
add('swap-letters','Longest run after changes','Sliding window','Medium','The text has capital letters only. You may change at most k letters. Return the length of the longest run of one letter you can create.','A window works if its length minus its most common letter is at most k.',
[['ABAB',2],['AABABBA',1],['',3],['AAAA',0],['ABCDE',1]],
function solve(text, k) {
  const counts = {};
  let start = 0, top = 0, best = 0;
  for (let end = 0; end < text.length; end++) {
    counts[text[end]] = (counts[text[end]] || 0) + 1;
    top = Math.max(top, counts[text[end]]);
    while (end - start + 1 - top > k) counts[text[start++]]--;
    best = Math.max(best, end - start + 1);
  }
  return best;
});
add('hidden-shuffle','Hidden shuffle','Sliding window','Medium','Return true if some part of the lowercase text is a rearrangement of the lowercase word.','Slide a window as long as the word and compare letter counts.',
[['tip','reptile'],['ab','axbyab'],['a','a'],['abc','ab'],['oot','footpath']],
function solve(word, text) {
  const key = s => [...s].sort().join('');
  const goal = key(word);
  for (let i = 0; i + word.length <= text.length; i++) if (key(text.slice(i, i + word.length)) === goal) return true;
  return false;
});
add('window-high','Highest in every window','Sliding window','Hard','Return the highest number of each window of k neighbouring numbers, from left to right. k is between 1 and the length of the list. Aim for O(n) time.','Keep a queue of positions whose numbers fall from front to back.',
[[[1,3,-1,-3,5,3,6,7],3],[[1],1],[[9,8,7],2],[[4,4,4],3],[[1,2,3,4],2]],
function solve(numbers, k) {
  const queue = [], out = [];
  numbers.forEach((n, i) => {
    while (queue.length && numbers[queue[queue.length - 1]] <= n) queue.pop();
    queue.push(i);
    if (queue[0] <= i - k) queue.shift();
    if (i >= k - 1) out.push(numbers[queue[0]]);
  });
  return out;
});
add('count-mirrors','Count the mirrors','Strings','Medium','Return how many parts of the text read the same both ways. Parts at different positions count separately, and single characters count.','Grow outwards from each character and each gap.',
[['abc'],['aaa'],[''],['abba'],['racecar']],
function solve(text) {
  let count = 0;
  for (let centre = 0; centre < text.length; centre++)
    for (const width of [0, 1]) {
      let i = centre, j = centre + width;
      while (i >= 0 && j < text.length && text[i] === text[j]) { count++; i--; j++; }
    }
  return count;
});
add('roman-value','Read a Roman numeral','Strings','Easy','Return the value of a valid Roman numeral between 1 and 3999.','A smaller sign before a larger one is subtracted.',
[['XIV'],['III'],['MCMXCIV'],['LVIII'],['CD']],
function solve(numeral) {
  const value = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < numeral.length; i++) {
    const v = value[numeral[i]];
    total += v < (value[numeral[i + 1]] || 0) ? -v : v;
  }
  return total;
});
add('add-binary','Add in binary','Strings','Easy','Two texts hold binary numbers. Return their sum as binary text without leading zeroes, or "0" for zero.','Add digit by digit from the right and carry.',
[['11','1'],['1010','1011'],['0','0'],['1','111'],['100','0']],
function solve(a, b) {
  let out = '', carry = 0;
  for (let i = a.length - 1, j = b.length - 1; i >= 0 || j >= 0 || carry; i--, j--) {
    const sum = (Number(a[i]) || 0) + (Number(b[j]) || 0) + carry;
    out = (sum % 2) + out;
    carry = sum >> 1;
  }
  return out.replace(/^0+(?=.)/, '');
});
add('multiply-text','Multiply big numbers','Strings','Medium','Two texts hold whole numbers that may be too long for normal number types. Return their product as text. Work digit by digit.','Digit i times digit j lands in place i + j or i + j + 1.',
[['12','34'],['0','999'],['123','456'],['99999999999','99999999999'],['7','8']],
function solve(a, b) {
  const digits = Array(a.length + b.length).fill(0);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) {
      const sum = a[i] * b[j] + digits[i + j + 1];
      digits[i + j + 1] = sum % 10;
      digits[i + j] += Math.floor(sum / 10);
    }
  return digits.join('').replace(/^0+(?=.)/, '');
});
add('unpack-text','Unpack the text','Stacks','Medium','In the packed text, 3[ab] means ab repeated three times, and packs can sit inside packs. Return the unpacked text. The input is valid.','At [ save where you were. At ] go back and append the repeats.',
[['2[go]3[x]'],['2[a3[b]]c'],['abc'],[''],['12[z]']],
function solve(packed) {
  const stack = [];
  let text = '', count = 0;
  for (const c of packed) {
    if (/\d/.test(c)) count = count * 10 + Number(c);
    else if (c === '[') { stack.push([text, count]); text = ''; count = 0; }
    else if (c === ']') { const [before, times] = stack.pop(); text = before + text.repeat(times); }
    else text += c;
  }
  return text;
});
add('rock-lane','Rocks on one lane','Stacks','Medium','Each number is a moving rock: its size, positive for right and negative for left. All move at one speed. When two meet, the smaller breaks; equal ones both break. Return the rocks left, in order.','Only a right-mover on the stack and a new left-mover can meet.',
[[[5,10,-5]],[[8,-8]],[[10,2,-5]],[[-2,-1,1,2]],[[]]],
function solve(rocks) {
  const stack = [];
  for (const r of rocks) {
    let alive = true;
    while (alive && r < 0 && stack[stack.length - 1] > 0) {
      const top = stack[stack.length - 1];
      if (top <= -r) stack.pop();
      if (top >= -r) alive = false;
    }
    if (alive) stack.push(r);
  }
  return stack;
});
add('next-higher','Next higher number','Stacks','Easy','For each number return the first higher number to its right, or -1 if there is none.','Go from right to left and keep only useful candidates on a stack.',
[[[2,1,2,4,3]],[[5,4]],[[]],[[1,2,3]],[[1,1,2]]],
function solve(numbers) {
  const out = [], stack = [];
  for (let i = numbers.length - 1; i >= 0; i--) {
    while (stack.length && stack[stack.length - 1] <= numbers[i]) stack.pop();
    out[i] = stack.length ? stack[stack.length - 1] : -1;
    stack.push(numbers[i]);
  }
  return out;
});
add('split-words','Split into known words','Dynamic programming','Medium','Return true if the text can be cut into one or more words from the list. Words may be used again.','Mark every position that can be the end of a valid cut.',
[['campusdrive',['campus','drive']],['offersletter',['offer','sletters','letter']],['aaa',['a']],['a',['b']],['redbusred',['red','bus']]],
function solve(text, words) {
  const ok = [true];
  for (let end = 1; end <= text.length; end++)
    ok[end] = words.some(w => w.length <= end && ok[end - w.length] && text.slice(end - w.length, end) === w);
  return Boolean(ok[text.length]);
});
add('decode-ways','Ways to decode','Dynamic programming','Medium','Letters were written as numbers: A is 1 up to Z is 26. Return how many ways the non-empty digit text can be read back. A 0 has no letter of its own.','The last letter used one digit or two.',
[['12'],['226'],['06'],['10'],['2101']],
function solve(digits) {
  let before = 1, now = digits[0] === '0' ? 0 : 1;
  for (let i = 1; i < digits.length; i++) {
    const two = Number(digits.slice(i - 1, i + 1));
    [before, now] = [now, (digits[i] !== '0' ? now : 0) + (two >= 10 && two <= 26 ? before : 0)];
  }
  return now;
});
add('ways-to-pay','Ways to pay','Dynamic programming','Medium','You have unlimited coins of each different value. Return in how many ways you can pay the amount exactly. The order of coins does not matter.','Handle one coin value at a time so that order is not counted.',
[[5,[1,2,5]],[3,[2]],[0,[7]],[10,[10]],[12,[1,5,10]]],
function solve(amount, coins) {
  const ways = Array(amount + 1).fill(0);
  ways[0] = 1;
  for (const c of coins) for (let a = c; a <= amount; a++) ways[a] += ways[a - c];
  return ways[amount];
});
add('even-split','Split evenly','Dynamic programming','Medium','All numbers are positive. Return true if they can be put into two groups with the same total.','Ask whether some selection reaches half of the total.',
[[[1,5,11,5]],[[1,2,3,5]],[[2,2]],[[7]],[[3,3,3,4,5]]],
function solve(numbers) {
  const total = numbers.reduce((a, b) => a + b, 0);
  if (total % 2) return false;
  let sums = new Set([0]);
  for (const n of numbers) sums = new Set([...sums, ...[...sums].map(s => s + n)]);
  return sums.has(total / 2);
});
add('cheapest-walk','Cheapest walk','Dynamic programming','Medium','Each cell of the grid has a cost that is not negative. Move only right or down from the top left to the bottom right. Return the lowest total cost, counting both end cells.','The best cost of a cell is its own cost plus the cheaper of the cells above and to the left.',
[[[[1,3,1],[1,5,1],[4,2,1]]],[[[1,2,3],[4,5,6]]],[[[9]]],[[[1,2],[1,1]]]],
function solve(grid) {
  const best = Array(grid[0].length).fill(Infinity);
  best[0] = 0;
  for (const row of grid)
    row.forEach((v, c) => { best[c] = v + Math.min(best[c], c ? best[c - 1] : Infinity); });
  return best[best.length - 1];
});
add('knapsack','Pack the bag','Dynamic programming','Medium','Item i has weights[i] and values[i], and can be packed at most once. Return the greatest total value that fits within the capacity.','For each item go through capacities from high to low.',
[[[1,3,4,5],[1,4,5,7],7],[[2],[3],1],[[],[],5],[[1,1],[10,20],2],[[5,4,6,3],[10,40,30,50],10]],
function solve(weights, values, capacity) {
  const best = Array(capacity + 1).fill(0);
  weights.forEach((w, i) => { for (let c = capacity; c >= w; c--) best[c] = Math.max(best[c], best[c - w] + values[i]); });
  return best[capacity];
});
add('largest-island','Largest island','Graphs','Medium','The grid holds 1 for land and 0 for water. Land joined up, down, left or right is one island. Return the number of cells in the largest island, or 0.','Measure each island once and mark its cells.',
[[[[0,1,1],[0,1,0],[1,0,0]]],[[[0]]],[[[1]]],[[[1,1],[1,1]]],[[[1,0,1],[0,0,1]]]],
function solve(grid) {
  const map = grid.map(r => [...r]);
  const size = (r, c) => {
    if (!map[r]?.[c]) return 0;
    map[r][c] = 0;
    return 1 + size(r + 1, c) + size(r - 1, c) + size(r, c + 1) + size(r, c - 1);
  };
  let best = 0;
  map.forEach((row, r) => row.forEach((_, c) => { best = Math.max(best, size(r, c)); }));
  return best;
});
add('spreading-rot','Spoiling fruit','Graphs','Medium','A crate holds 0 for empty, 1 for fresh and 2 for spoiled. Each minute, fresh fruit directly beside spoiled fruit spoils. Return the minutes until none is fresh, or -1 if some stays fresh.','Start a breadth-first search from every spoiled fruit at once.',
[[[[2,1,1],[1,1,0],[0,1,1]]],[[[2,1,1],[0,1,1],[1,0,1]]],[[[0,2]]],[[[1]]],[[[2,1,1,1]]]],
function solve(crate) {
  const g = crate.map(r => [...r]);
  let edge = [], fresh = 0, minutes = 0;
  g.forEach((row, r) => row.forEach((v, c) => { if (v === 2) edge.push([r, c]); if (v === 1) fresh++; }));
  while (fresh && edge.length) {
    const next = [];
    for (const [r, c] of edge)
      for (const [y, x] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]])
        if (g[y]?.[x] === 1) { g[y][x] = 2; fresh--; next.push([y, x]); }
    edge = next;
    minutes++;
  }
  return fresh ? -1 : minutes;
});
add('friend-circles','Separate groups','Graphs','Medium','People are numbered 0 to n-1 and each pair [a, b] knows each other. People connected through others belong to one group. Return the number of groups.','Union-find: every link that joins two groups lowers the count by one.',
[[5,[[0,1],[1,2],[3,4]]],[3,[]],[1,[]],[4,[[0,1],[2,3],[1,2]]],[4,[[0,1],[1,0]]]],
function solve(n, pairs) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const root = x => (parent[x] === x ? x : (parent[x] = root(parent[x])));
  let groups = n;
  for (const [a, b] of pairs) {
    const x = root(a), y = root(b);
    if (x !== y) { parent[x] = y; groups--; }
  }
  return groups;
});
// Public LeetCode pages with a closely related problem.
export const similar={
'pair-budget':'two-sum','same-letters':'valid-anagram','letter-families':'group-anagrams','target-segments':'subarray-sum-equals-k','consecutive-ids':'longest-consecutive-sequence','best-streak-sum':'maximum-subarray','others-product':'product-of-array-except-self','missing-token':'first-missing-positive','balance-point':'find-pivot-index','mirror-text':'valid-palindrome','shared-start':'longest-common-prefix','reverse-word-order':'reverse-words-in-a-string','longest-mirror':'longest-palindromic-substring','version-order':'compare-version-numbers','sorted-pair':'two-sum-ii-input-array-is-sorted','zero-sum-trios':'3sum','billboard-water':'container-with-most-water','terrace-rain':'trapping-rain-water','fresh-stretch':'longest-substring-without-repeating-characters','shortest-target':'minimum-size-subarray-sum','cover-letters':'minimum-window-substring','mixed-brackets':'valid-parentheses','next-warmer':'daily-temperatures','postfix-calc':'evaluate-reverse-polish-notation','poster-area':'largest-rectangle-in-histogram','find-slot':'search-insert-position','value-range':'find-first-and-last-position-of-element-in-sorted-array','rotated-lookup':'search-in-rotated-sorted-array','delivery-capacity':'capacity-to-ship-packages-within-d-days','frequent-skills':'top-k-frequent-words','stair-ways':'climbing-stairs','fewest-notes':'coin-change','no-neighbours':'house-robber','rising-picks':'longest-increasing-subsequence','common-order':'longest-common-subsequence','edit-steps':'edit-distance','grid-paths':'unique-paths-ii','count-islands':'number-of-islands','course-order':'course-schedule','cheapest-route':'network-delay-time','tree-depth':'maximum-depth-of-binary-tree','tree-levels':'binary-tree-level-order-traversal','valid-search-tree':'validate-binary-search-tree','all-subsets':'subsets','queen-count':'n-queens-ii','first-unique':'first-unique-character-in-a-string','merge-values':'merge-sorted-array','longest-run':'longest-continuous-increasing-subsequence','rotate-values':'rotate-array','running-total':'running-sum-of-1d-array','interval-union':'merge-intervals','compress-runs':'string-compression',
'repeat-check':'contains-duplicate','buy-low-sell-high':'best-time-to-buy-and-sell-stock','trade-every-day':'best-time-to-buy-and-sell-stock-ii','more-than-half':'majority-element','zeroes-last':'move-zeroes','lone-number':'single-number','absent-number':'missing-number','count-ones':'number-of-1-bits','ones-up-to':'counting-bits','three-kinds':'sort-colors','sorted-squares':'squares-of-a-sorted-array','unique-sorted':'remove-duplicates-from-sorted-array','next-arrangement':'next-permutation','best-product-run':'maximum-product-subarray','reach-the-end':'jump-game','fewest-jumps':'jump-game-ii','fuel-circuit':'gas-station','sweet-shares':'candy','drop-overlaps':'non-overlapping-intervals','slot-in':'insert-interval','spiral-read':'spiral-matrix','quarter-turn':'rotate-image','zero-cross':'set-matrix-zeroes','grid-lookup':'search-a-2d-matrix','rotated-low':'find-minimum-in-rotated-sorted-array','whole-root':'sqrtx','any-peak':'find-peak-element','kth-top':'kth-largest-element-in-an-array','nearest-spots':'k-closest-points-to-origin','stone-clash':'last-stone-weight','cool-down':'task-scheduler','swap-letters':'longest-repeating-character-replacement','hidden-shuffle':'permutation-in-string','window-high':'sliding-window-maximum','count-mirrors':'palindromic-substrings','roman-value':'roman-to-integer','add-binary':'add-binary','multiply-text':'multiply-strings','unpack-text':'decode-string','rock-lane':'asteroid-collision','next-higher':'next-greater-element-i','split-words':'word-break','decode-ways':'decode-ways','ways-to-pay':'coin-change-ii','even-split':'partition-equal-subset-sum','cheapest-walk':'minimum-path-sum','largest-island':'max-area-of-island','spreading-rot':'rotting-oranges','friend-circles':'number-of-provinces'};
