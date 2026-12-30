// Third batch of coding problems, in DriveReady's own words with our own solutions.
export const bank3=[];
const add=(id,title,topic,level,description,hint,inputs,solve)=>bank3.push({id,title,topic,level,description,hint,inputs,solve});
add('digit-root','Keep adding digits','Maths','Easy','Add the digits of the non-negative number n. Repeat with the result until one digit is left, and return it.','A loop inside a loop works. There is also a formula with remainder 9.',[[38],[0],[9],[12345],[999999]],
function solve(n) {
  while (n > 9) n = [...String(n)].reduce((a, d) => a + Number(d), 0);
  return n;
});
add('common-divisor','Largest shared divisor','Maths','Easy','Return the largest whole number that divides both a and b. Both are positive.','Replace the pair (a, b) by (b, a mod b) until b is 0.',[[12,18],[7,5],[100,10],[270,192],[1,1]],
function solve(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
});
add('count-primes','Primes below a limit','Maths','Medium','Return how many prime numbers are smaller than n.','Cross out the multiples of each prime you find.',[[10],[2],[0],[100],[5000]],
function solve(n) {
  const crossed = Array(n).fill(false);
  let count = 0;
  for (let i = 2; i < n; i++) {
    if (crossed[i]) continue;
    count++;
    for (let j = i * i; j < n; j += i) crossed[j] = true;
  }
  return count;
});
add('prime-parts','Prime factors','Maths','Easy','Return the prime factors of n in ascending order, repeating a factor as often as it divides n. n is at least 1.','Divide by 2 as long as possible, then 3, and so on up to the square root.',[[12],[7],[1],[360],[9797]],
function solve(n) {
  const out = [];
  for (let d = 2; d * d <= n; d++) while (n % d === 0) { out.push(d); n /= d; }
  if (n > 1) out.push(n);
  return out;
});
add('power-mod','Power with remainder','Maths','Medium','Return base to the power exponent, modulo mod. The exponent can be large, so use repeated squaring. mod is between 1 and 30000.','Square the base and halve the exponent.',[[2,10,1000],[3,0,7],[5,3,13],[7,1000000,9973],[10,5,1]],
function solve(base, exponent, mod) {
  let result = 1 % mod;
  base %= mod;
  while (exponent > 0) {
    if (exponent % 2) result = (result * base) % mod;
    base = (base * base) % mod;
    exponent = Math.floor(exponent / 2);
  }
  return result;
});
add('pascal-row','Row of Pascal','Maths','Easy','In Pascal\'s triangle each inner number is the sum of the two above it. Return row n, where row 0 is [1].','Build each row from the one before.',[[3],[0],[1],[6],[10]],
function solve(n) {
  let row = [1];
  for (let i = 0; i < n; i++) row = [1, ...row.slice(1).map((v, j) => v + row[j]), 1];
  return row;
});
add('trailing-zeroes','Zeroes at the end of a factorial','Maths','Medium','Return how many zeroes n! ends with. Do not compute the factorial.','Every zero needs a factor 5. Count multiples of 5, 25, 125 and so on.',[[5],[4],[25],[100],[1000]],
function solve(n) {
  let count = 0;
  while (n) { n = Math.floor(n / 5); count += n; }
  return count;
});
add('column-label','Spreadsheet column','Maths','Easy','Columns are labelled A to Z, then AA, AB and so on. Return the label of column n, where 1 is A.','This is base 26 without a zero, so subtract one before each division.',[[1],[28],[26],[701],[52]],
function solve(n) {
  let label = '';
  while (n > 0) {
    n--;
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26);
  }
  return label;
});
add('happy-path','Squares that end at one','Maths','Easy','Replace n by the sum of the squares of its digits, again and again. Return true if you reach 1 and false if you get stuck in a loop. n is positive.','Remember the numbers you have seen.',[[19],[2],[1],[7],[20]],
function solve(n) {
  const seen = new Set();
  while (n !== 1 && !seen.has(n)) {
    seen.add(n);
    n = [...String(n)].reduce((a, d) => a + d * d, 0);
  }
  return n === 1;
});
add('overlap-area','Shared floor area','Maths','Medium','Two rectangles are given as [left, bottom, right, top]. Return the area they share, or 0.','Find the shared width and the shared height separately.',[[[0,0,4,4],[2,2,6,6]],[[0,0,1,1],[1,1,2,2]],[[0,0,5,5],[1,1,2,3]],[[-3,-3,0,0],[-1,-1,4,4]]],
function solve(a, b) {
  const width = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const height = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return width > 0 && height > 0 ? width * height : 0;
});
add('is-subsequence','Letters in order','Two pointers','Easy','Return true if the letters of word appear in text in the same order, possibly with others in between.','Move through the word only when a letter matches.',[['ace','abcde'],['aec','abcde'],['','x'],['ab','a'],['job','jumbo']],
function solve(word, text) {
  let i = 0;
  for (const c of text) if (c === word[i]) i++;
  return i >= word.length;
});
add('one-removal','Mirror after one removal','Two pointers','Medium','Return true if the text reads the same both ways, or would after removing one character.','At the first mismatch try skipping either side.',[['abca'],['abc'],[''],['deeee'],['racecar'],['abcdef']],
function solve(text) {
  const mirror = (i, j) => { while (i < j) if (text[i++] !== text[j--]) return false; return true; };
  for (let i = 0, j = text.length - 1; i < j; i++, j--)
    if (text[i] !== text[j]) return mirror(i + 1, j) || mirror(i, j - 1);
  return true;
});
add('nearest-trio','Trio closest to a goal','Two pointers','Medium','Choose three different positions. Return the sum closest to goal. If two sums are equally close, return the smaller. There are at least three numbers.','Sort, fix one number and move two pointers.',[[[-1,2,1,-4],1],[[0,0,0],1],[[1,2,3,4],7],[[5,5,5,20],18],[[1,1,3,5],6]],
function solve(numbers, goal) {
  const v = [...numbers].sort((a, b) => a - b);
  let best = null;
  for (let i = 0; i < v.length - 2; i++) {
    let j = i + 1, k = v.length - 1;
    while (j < k) {
      const sum = v[i] + v[j] + v[k], d = Math.abs(sum - goal);
      if (best === null || d < Math.abs(best - goal) || (d === Math.abs(best - goal) && sum < best)) best = sum;
      if (sum < goal) j++;
      else k--;
    }
  }
  return best;
});
add('boats','Rescue boats','Two pointers','Medium','Each boat carries at most two people and at most limit kilograms. Nobody weighs more than limit. Return the fewest boats needed.','Pair the heaviest person with the lightest if they fit.',[[[1,2],3],[[3,2,2,1],3],[[5],5],[[],4],[[3,5,3,4],5]],
function solve(weights, limit) {
  const w = [...weights].sort((a, b) => a - b);
  let i = 0, j = w.length - 1, boats = 0;
  while (i <= j) {
    if (w[i] + w[j] <= limit) i++;
    j--;
    boats++;
  }
  return boats;
});
add('ones-with-flips','Longest run of ones','Sliding window','Medium','The list holds 0 and 1. You may turn at most k zeroes into ones. Return the length of the longest run of ones you can get.','Keep a window with at most k zeroes.',[[[1,1,0,0,1,1,1,0,1],1],[[0,0],0],[[],2],[[0,0,0],3],[[1,0,1,0,1],1]],
function solve(bits, k) {
  let start = 0, zeroes = 0, best = 0;
  for (let end = 0; end < bits.length; end++) {
    if (!bits[end]) zeroes++;
    while (zeroes > k) if (!bits[start++]) zeroes--;
    best = Math.max(best, end - start + 1);
  }
  return best;
});
add('two-baskets','Two baskets','Sliding window','Medium','Trees in a row each bear one kind of fruit, given as a number. Walk right from any tree, taking one fruit per tree, with only two baskets of one kind each. Return the most fruit you can take.','Find the longest stretch with at most two different numbers.',[[[1,2,1]],[[0,1,2,2]],[[]],[[1,2,3,2,2]],[[3,3,3,1,2,1,1,2,3,3,4]]],
function solve(trees) {
  const counts = new Map();
  let start = 0, best = 0;
  trees.forEach((t, end) => {
    counts.set(t, (counts.get(t) || 0) + 1);
    while (counts.size > 2) {
      const f = trees[start++];
      if (counts.get(f) === 1) counts.delete(f);
      else counts.set(f, counts.get(f) - 1);
    }
    best = Math.max(best, end - start + 1);
  });
  return best;
});
add('product-below','Segments with a small product','Sliding window','Medium','All numbers are positive. Return how many contiguous, non-empty segments have a product strictly below limit.','For each right end count the valid left ends.',[[[10,5,2,6],100],[[1,2,3],0],[[1,1,1],2],[[],5],[[4,3,2],12]],
function solve(numbers, limit) {
  if (limit <= 1) return 0;
  let start = 0, product = 1, count = 0;
  numbers.forEach((n, end) => {
    product *= n;
    while (product >= limit) product /= numbers[start++];
    count += end - start + 1;
  });
  return count;
});
add('vowel-window','Most vowels in a window','Sliding window','Easy','Return the greatest number of vowels (a, e, i, o, u) in any k neighbouring letters of the lowercase text. k is between 1 and the length of the text.','Update the count from the letter that enters and the one that leaves.',[['abciiidef',3],['aeiou',2],['xyz',1],['leetcode',3],['placement',4]],
function solve(text, k) {
  const v = c => ('aeiou'.includes(c) ? 1 : 0);
  let now = 0, best = 0;
  for (let i = 0; i < text.length; i++) {
    now += v(text[i]) - (i >= k ? v(text[i - k]) : 0);
    if (i >= k - 1) best = Math.max(best, now);
  }
  return best;
});
add('shared-values','Values in both lists','Maps','Easy','Return the different values that occur in both lists, sorted ascending.','Put one list in a set.',[[[1,2,2,1],[2,2]],[[4,9,5],[9,4,9,8,4]],[[],[1]],[[3],[3]],[[7,1,5],[5,7,2]]],
function solve(a, b) {
  const other = new Set(b);
  return [...new Set(a)].filter(v => other.has(v)).sort((x, y) => x - y);
});
add('same-pattern','Same pattern','Maps','Easy','Return true if letters of the first word can be swapped one-for-one for other letters to get the second. Two letters may not become the same one.','Check the mapping in both directions.',[['egg','add'],['foo','bar'],['paper','title'],['ab','aa'],['','']],
function solve(a, b) {
  if (a.length !== b.length) return false;
  const go = new Map(), back = new Map();
  for (let i = 0; i < a.length; i++) {
    if ((go.get(a[i]) ?? b[i]) !== b[i] || (back.get(b[i]) ?? a[i]) !== a[i]) return false;
    go.set(a[i], b[i]);
    back.set(b[i], a[i]);
  }
  return true;
});
add('near-repeat','Repeat close by','Maps','Easy','Return true if two equal numbers stand at most k positions apart.','Remember the last position of each number.',[[[1,2,3,1],3],[[1,2,3,1],2],[[],1],[[5,5],0],[[1,0,1,1],1]],
function solve(numbers, k) {
  const last = new Map();
  for (let i = 0; i < numbers.length; i++) {
    if (last.has(numbers[i]) && i - last.get(numbers[i]) <= k) return true;
    last.set(numbers[i], i);
  }
  return false;
});
add('divisible-segments','Segments divisible by k','Maps','Medium','Return how many contiguous, non-empty segments have a sum divisible by k. k is at least 1.','Two running totals with the same remainder enclose such a segment.',[[[4,5,0,-2,-3,1],5],[[5],9],[[],3],[[1,2,3],3],[[0,0],7]],
function solve(numbers, k) {
  const seen = new Map([[0, 1]]);
  let rest = 0, count = 0;
  for (const n of numbers) {
    rest = (((rest + n) % k) + k) % k;
    count += seen.get(rest) || 0;
    seen.set(rest, (seen.get(rest) || 0) + 1);
  }
  return count;
});
add('balanced-bits','As many ones as zeroes','Maps','Medium','The list holds 0 and 1. Return the length of the longest contiguous part with equally many of each.','Count a zero as -1. Equal running totals enclose a balanced part.',[[[0,1]],[[0,1,0]],[[]],[[1,1,1]],[[0,0,1,0,0,0,1,1]]],
function solve(bits) {
  const first = new Map([[0, -1]]);
  let total = 0, best = 0;
  bits.forEach((b, i) => {
    total += b ? 1 : -1;
    if (first.has(total)) best = Math.max(best, i - first.get(total));
    else first.set(total, i);
  });
  return best;
});
add('ransom-note','Cut-out letters','Maps','Easy','Return true if the note can be built from the letters of the magazine, using each magazine letter once.','Count the letters you have.',[['aa','aab'],['aa','ab'],['','a'],['job','object'],['z','']],
function solve(note, magazine) {
  const have = {};
  for (const c of magazine) have[c] = (have[c] || 0) + 1;
  for (const c of note) { if (!have[c]) return false; have[c]--; }
  return true;
});
add('longest-from-letters','Longest mirror you can build','Greedy','Easy','You may arrange the letters of the text freely and leave some out. Return the length of the longest text you can build that reads the same both ways.','Use pairs, plus one single letter in the middle.',[['abccccdd'],['a'],[''],['bb'],['aaabbbcc']],
function solve(text) {
  const odd = new Set();
  for (const c of text) if (!odd.delete(c)) odd.add(c);
  return text.length - Math.max(0, odd.size - 1);
});
add('cut-zones','Cut into closed zones','Greedy','Medium','Cut the lowercase text into as many parts as possible so that no letter occurs in two parts. Return the lengths of the parts in order.','A part can end only after the last occurrence of every letter in it.',[['ababcbacadefegdehijhklij'],['abc'],[''],['aaa'],['abacdd']],
function solve(text) {
  const out = [];
  let start = 0, end = 0;
  for (let i = 0; i < text.length; i++) {
    end = Math.max(end, text.lastIndexOf(text[i]));
    if (i === end) { out.push(end - start + 1); start = i + 1; }
  }
  return out;
});
add('burst-balloons','Fewest arrows','Greedy','Medium','Each balloon covers [start, end] on a line. An arrow shot at x bursts every balloon with start <= x <= end. Return the fewest arrows that burst all.','Shoot at the end of the balloon that ends first.',[[[[10,16],[2,8],[1,6],[7,12]]],[[[1,2],[3,4]]],[[]],[[[1,2],[2,3],[3,4],[4,5]]]],
function solve(balloons) {
  let arrows = 0, at = -Infinity;
  for (const [s, e] of [...balloons].sort((a, b) => a[1] - b[1])) if (s > at) { arrows++; at = e; }
  return arrows;
});
add('feed-children','Match the portions','Greedy','Easy','Child i is content with a portion of at least needs[i]. Each child gets at most one portion. Return how many children can be content.','Serve the least hungry child with the smallest portion that works.',[[[1,2,3],[1,1]],[[1,2],[1,2,3]],[[],[1]],[[5],[4]],[[2,3,2],[3,2,1]]],
function solve(needs, portions) {
  const n = [...needs].sort((a, b) => a - b);
  let i = 0;
  for (const p of [...portions].sort((a, b) => a - b)) if (i < n.length && p >= n[i]) i++;
  return i;
});
add('job-profit','Best paid jobs','Greedy','Medium','Each job is [deadline, pay] and takes one day. A job pays only if done by its deadline, where day 1 is the first day. Do one job per day. Return the greatest total pay.','Take the best paid jobs first and put each on the latest free day.',[[[[4,20],[1,10],[1,40],[1,30]]],[[[2,100],[1,19],[2,27],[1,25],[3,15]]],[[]],[[[1,5]]],[[[2,10],[2,20],[2,30]]]],
function solve(jobs) {
  const taken = new Set();
  let total = 0;
  for (const [deadline, pay] of [...jobs].sort((a, b) => b[1] - a[1]))
    for (let d = deadline; d > 0; d--) if (!taken.has(d)) { taken.add(d); total += pay; break; }
  return total;
});
add('drop-digits','Smallest after removals','Stacks','Medium','Remove exactly k digits from the number text so that the rest, in order, is as small as possible. Return it without leading zeroes, or "0" if nothing is left. k is not more than the length.','Drop a digit when a smaller one follows it.',[['1432219',3],['10200',1],['10',2],['9',0],['112',1],['12345',2]],
function solve(digits, k) {
  const stack = [];
  for (const d of digits) {
    while (k && stack.length && stack[stack.length - 1] > d) { stack.pop(); k--; }
    stack.push(d);
  }
  return stack.slice(0, stack.length - k).join('').replace(/^0+/, '') || '0';
});
add('undo-typing','Typing with backspace','Stacks','Easy','In the typed text a # deletes the character before it, if any. Return the final text.','A stack removes the last character for you.',[['ab#c'],['a##c'],['###'],['abc'],['x#y#z']],
function solve(typed) {
  const out = [];
  for (const c of typed) c === '#' ? out.pop() : out.push(c);
  return out.join('');
});
add('short-path','Tidy a file path','Stacks','Medium','Return the shortest form of an absolute path. A single dot means the same folder, two dots mean one folder up, and repeated slashes count as one.','Split at slashes and keep folder names on a stack.',[['/home//docs/'],['/a/./b/../../c'],['/../'],['/'],['/x/y/z/..']],
function solve(path) {
  const stack = [];
  for (const part of path.split('/')) {
    if (part === '..') stack.pop();
    else if (part && part !== '.') stack.push(part);
  }
  return '/' + stack.join('/');
});
add('span-days','Days at or below today','Stacks','Medium','For each day return how many days in a row, ending that day, had a price not above that day\'s price.','Pop earlier days with a lower or equal price.',[[[100,80,60,70,60,75,85]],[[1,2,3]],[[]],[[5,5]],[[3,1,2]]],
function solve(prices) {
  const stack = [];
  return prices.map((p, i) => {
    while (stack.length && prices[stack[stack.length - 1]] <= p) stack.pop();
    const span = i - (stack.length ? stack[stack.length - 1] : -1);
    stack.push(i);
    return span;
  });
});
add('longest-valid-brackets','Longest valid brackets','Stacks','Hard','The text contains only ( and ). Return the length of the longest contiguous part that is correctly bracketed.','Keep positions on a stack, with the last unmatched position at the bottom.',[['(()'],[')()())'],[''],['()(()'],['()(())']],
function solve(text) {
  const stack = [-1];
  let best = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') { stack.push(i); continue; }
    stack.pop();
    if (!stack.length) stack.push(i);
    else best = Math.max(best, i - stack[stack.length - 1]);
  }
  return best;
});
add('eating-speed','Slowest speed that works','Binary search','Medium','Each hour you pick one pile and finish up to speed items of it. Return the smallest speed that finishes all piles within the given hours. There are at least as many hours as piles.','A higher speed never takes longer, so search on the speed.',[[[3,6,7,11],8],[[30,11,23,4,20],5],[[5],5],[[1,1],2],[[8,8],3]],
function solve(piles, hours) {
  let low = 1, high = Math.max(...piles);
  while (low < high) {
    const mid = (low + high) >> 1;
    if (piles.reduce((t, p) => t + Math.ceil(p / mid), 0) <= hours) high = mid;
    else low = mid + 1;
  }
  return low;
});
add('fair-pages','Share out the pages','Binary search','Hard','Books must be split in order among exactly students readers, each getting at least one whole book. Return the smallest possible value of the most pages anyone reads, or -1 if there are fewer books than students.','Guess a limit and count how many readers it needs.',[[[12,34,67,90],2],[[5],2],[[10,20,30],3],[[7,2,5,10,8],2],[[1,1,1,1],2]],
function solve(pages, students) {
  if (pages.length < students) return -1;
  let low = Math.max(...pages), high = pages.reduce((a, b) => a + b, 0);
  while (low < high) {
    const mid = (low + high) >> 1;
    let readers = 1, load = 0;
    for (const p of pages) {
      if (load + p > mid) { readers++; load = 0; }
      load += p;
    }
    if (readers <= students) high = mid;
    else low = mid + 1;
  }
  return low;
});
add('far-stalls','Stalls far apart','Binary search','Medium','Place count animals in stalls at the given positions so that the smallest distance between any two is as large as possible. Return that distance. count is at least 2 and not more than the stalls.','Guess a distance and place animals greedily.',[[[1,2,4,8,9],3],[[5,1],2],[[1,2,3],3],[[10,1,2,7,5],3],[[0,100,50],2]],
function solve(positions, count) {
  const p = [...positions].sort((a, b) => a - b);
  let low = 1, high = p[p.length - 1] - p[0];
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    let placed = 1, last = p[0];
    for (const x of p) if (x - last >= mid) { placed++; last = x; }
    if (placed >= count) low = mid;
    else high = mid - 1;
  }
  return low;
});
add('single-in-sorted','Odd one in a sorted list','Binary search','Medium','The list is sorted, and every number appears exactly twice except one. Return that one in O(log n) time.','Before the single number, pairs start at even positions.',[[[1,1,2,3,3,4,4]],[[3]],[[1,2,2]],[[5,5,9]],[[0,0,1,1,6,7,7]]],
function solve(numbers) {
  let low = 0, high = numbers.length - 1;
  while (low < high) {
    let mid = (low + high) >> 1;
    if (mid % 2) mid--;
    if (numbers[mid] === numbers[mid + 1]) low = mid + 2;
    else high = mid;
  }
  return numbers[low];
});
add('lucky-largest','Largest number from pieces','Sorting','Medium','Join the non-negative numbers in the order that gives the largest number. Return it as text, without extra leading zeroes.','Compare two pieces by joining them both ways.',[[[10,2]],[[3,30,34,5,9]],[[0,0]],[[7]],[[12,121]]],
function solve(numbers) {
  const text = numbers.map(String).sort((a, b) => (b + a > a + b ? 1 : b + a < a + b ? -1 : 0)).join('');
  return text.replace(/^0+(?=.)/, '');
});
add('count-inversions','Pairs out of order','Sorting','Hard','Return how many pairs of positions i < j hold numbers with the first greater than the second. Aim for O(n log n) time.','During merge sort, a number taken from the right half passes everything left in the left half.',[[[2,4,1,3,5]],[[5,4,3,2,1]],[[]],[[1,1]],[[3,1,2]]],
function solve(numbers) {
  let count = 0;
  const sort = a => {
    if (a.length < 2) return a;
    const mid = a.length >> 1, left = sort(a.slice(0, mid)), right = sort(a.slice(mid)), out = [];
    let i = 0, j = 0;
    while (i < left.length || j < right.length) {
      if (j === right.length || (i < left.length && left[i] <= right[j])) out.push(left[i++]);
      else { out.push(right[j++]); count += left.length - i; }
    }
    return out;
  };
  sort(numbers);
  return count;
});
add('relative-order','Sort by a given order','Sorting','Easy','Sort the numbers so that those in order come first, in that order. The remaining numbers follow in ascending order. The numbers in order are all different.','Give each number a rank.',[[[2,3,1,3,2,4,6,7,9,2,19],[2,1,4,3,9,6]],[[5,4],[]],[[],[1]],[[1,2,3],[3]]],
function solve(numbers, order) {
  const rank = new Map(order.map((v, i) => [v, i]));
  const r = v => (rank.has(v) ? rank.get(v) : Infinity);
  return [...numbers].sort((a, b) => (r(a) === r(b) ? a - b : r(a) - r(b)));
});
add('circle-robber','Skip neighbours in a circle','Dynamic programming','Medium','Stalls stand in a circle, so the first and last are neighbours. You may not collect from two neighbouring stalls. Return the greatest total. Rewards are not negative.','Solve it once without the first stall and once without the last.',[[[2,3,2]],[[1,2,3,1]],[[5]],[[]],[[4,1,2,7,5,3,1]]],
function solve(rewards) {
  if (rewards.length === 1) return rewards[0];
  const line = list => {
    let take = 0, skip = 0;
    for (const r of list) [take, skip] = [skip + r, Math.max(skip, take)];
    return Math.max(take, skip);
  };
  return Math.max(line(rewards.slice(1)), line(rewards.slice(0, -1)));
});
add('climb-cost','Cheapest climb','Dynamic programming','Easy','Paying cost[i] lets you go one or two steps up from step i. You may start at step 0 or 1. Return the lowest cost to get past the last step. There are at least two steps.','The cost to reach a step depends on the two steps below.',[[[10,15,20]],[[1,100,1,1,1,100,1,1,100,1]],[[0,0]],[[5,1]],[[3,2,4]]],
function solve(cost) {
  let a = 0, b = 0;
  for (let i = 2; i <= cost.length; i++) [a, b] = [b, Math.min(b + cost[i - 1], a + cost[i - 2])];
  return b;
});
add('perfect-squares','Fewest squares','Dynamic programming','Medium','Return the fewest square numbers (1, 4, 9, ...) that add up to n. n is positive.','Try every square as the last one.',[[12],[13],[1],[7],[100]],
function solve(n) {
  const best = [0];
  for (let i = 1; i <= n; i++) {
    best[i] = Infinity;
    for (let s = 1; s * s <= i; s++) best[i] = Math.min(best[i], best[i - s * s] + 1);
  }
  return best[n];
});
add('longest-mirror-order','Longest mirror in order','Dynamic programming','Medium','You may delete characters but not reorder them. Return the length of the longest text left that reads the same both ways.','If both ends match, use them. Otherwise drop one end.',[['bbbab'],['cbbd'],[''],['agbdba'],['abc']],
function solve(text) {
  const n = text.length, best = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = i; j < n; j++)
      best[i][j] = i === j ? 1 : text[i] === text[j] ? 2 + (i + 1 <= j - 1 ? best[i + 1][j - 1] : 0) : Math.max(best[i + 1][j], best[i][j - 1]);
  return n ? best[0][n - 1] : 0;
});
add('largest-square','Largest square of ones','Dynamic programming','Medium','The grid holds 0 and 1. Return the area of the largest square that contains only ones.','A square ending at a cell is limited by the squares above, left and diagonal.',[[[[1,0,1,0,0],[1,0,1,1,1],[1,1,1,1,1],[1,0,0,1,0]]],[[[0,1],[1,0]]],[[[0]]],[[[1,1],[1,1]]]],
function solve(grid) {
  let best = 0;
  const side = grid.map(r => r.map(() => 0));
  for (let r = 0; r < grid.length; r++)
    for (let c = 0; c < grid[r].length; c++)
      if (grid[r][c]) {
        side[r][c] = r && c ? 1 + Math.min(side[r - 1][c], side[r][c - 1], side[r - 1][c - 1]) : 1;
        best = Math.max(best, side[r][c]);
      }
  return best * best;
});
add('cut-rod','Cut the rod','Dynamic programming','Medium','A rod of length n sells for prices[n - 1]. You may cut the whole rod into pieces of whole length. Its length equals the number of prices. Return the greatest income.','Try each length for the first piece.',[[[1,5,8,9]],[[3]],[[1,5,8,9,10,17,17,20]],[[2,1]],[[]]],
function solve(prices) {
  const best = [0];
  for (let len = 1; len <= prices.length; len++) {
    best[len] = 0;
    for (let cut = 1; cut <= len; cut++) best[len] = Math.max(best[len], prices[cut - 1] + best[len - cut]);
  }
  return best[prices.length];
});
add('find-judge','The trusted person','Graphs','Easy','People are numbered 1 to n. A pair [a, b] means a trusts b. The judge trusts nobody and is trusted by everyone else. Return the judge, or -1. No pair is repeated.','Add one for trust received and subtract one for trust given.',[[2,[[1,2]]],[3,[[1,3],[2,3]]],[3,[[1,3],[2,3],[3,1]]],[1,[]],[3,[[1,2],[2,3]]]],
function solve(n, trust) {
  const score = Array(n + 1).fill(0);
  for (const [a, b] of trust) { score[a]--; score[b]++; }
  for (let p = 1; p <= n; p++) if (score[p] === n - 1) return p;
  return -1;
});
add('two-teams','Split into two teams','Graphs','Medium','People are numbered 0 to n-1. Each pair [a, b] dislikes each other. Return true if everyone can be put into two teams with no such pair in one team.','Colour neighbours in alternating colours.',[[4,[[0,1],[0,2],[1,3]]],[3,[[0,1],[1,2],[0,2]]],[1,[]],[5,[[0,1],[1,2],[2,3],[3,4],[0,4]]]],
function solve(n, pairs) {
  const next = Array.from({ length: n }, () => []), team = Array(n).fill(0);
  for (const [a, b] of pairs) { next[a].push(b); next[b].push(a); }
  for (let s = 0; s < n; s++) {
    if (team[s]) continue;
    team[s] = 1;
    const stack = [s];
    while (stack.length) {
      const p = stack.pop();
      for (const q of next[p]) {
        if (team[q] === team[p]) return false;
        if (!team[q]) { team[q] = -team[p]; stack.push(q); }
      }
    }
  }
  return true;
});
add('wire-cost','Cheapest network','Graphs','Hard','Offices are numbered 0 to n-1. Each possible cable is [a, b, cost]. Return the lowest total cost that connects all offices, or -1 if impossible.','Add cables from cheap to expensive, skipping those that close a loop.',[[3,[[0,1,5],[1,2,6],[0,2,1]]],[4,[[0,1,3],[2,3,4]]],[1,[]],[4,[[0,1,1],[1,2,2],[2,3,3],[0,3,10],[0,2,9]]]],
function solve(n, cables) {
  const parent = Array.from({ length: n }, (_, i) => i);
  const root = x => (parent[x] === x ? x : (parent[x] = root(parent[x])));
  let total = 0, joined = 1;
  for (const [a, b, cost] of [...cables].sort((x, y) => x[2] - y[2]))
    if (root(a) !== root(b)) { parent[root(a)] = root(b); total += cost; joined++; }
  return joined === n ? total : -1;
});
export const similar3={'digit-root':'add-digits','count-primes':'count-primes','pascal-row':'pascals-triangle-ii','trailing-zeroes':'factorial-trailing-zeroes','column-label':'excel-sheet-column-title','happy-path':'happy-number','is-subsequence':'is-subsequence','one-removal':'valid-palindrome-ii','nearest-trio':'3sum-closest','boats':'boats-to-save-people','ones-with-flips':'max-consecutive-ones-iii','two-baskets':'fruit-into-baskets','product-below':'subarray-product-less-than-k','vowel-window':'maximum-number-of-vowels-in-a-substring-of-given-length','shared-values':'intersection-of-two-arrays','same-pattern':'isomorphic-strings','near-repeat':'contains-duplicate-ii','divisible-segments':'subarray-sums-divisible-by-k','balanced-bits':'contiguous-array','ransom-note':'ransom-note','longest-from-letters':'longest-palindrome','cut-zones':'partition-labels','burst-balloons':'minimum-number-of-arrows-to-burst-balloons','feed-children':'assign-cookies','drop-digits':'remove-k-digits','undo-typing':'backspace-string-compare','short-path':'simplify-path','span-days':'online-stock-span','longest-valid-brackets':'longest-valid-parentheses','eating-speed':'koko-eating-bananas','fair-pages':'split-array-largest-sum','far-stalls':'magnetic-force-between-two-balls','single-in-sorted':'single-element-in-a-sorted-array','lucky-largest':'largest-number','relative-order':'relative-sort-array','circle-robber':'house-robber-ii','climb-cost':'min-cost-climbing-stairs','perfect-squares':'perfect-squares','longest-mirror-order':'longest-palindromic-subsequence','largest-square':'maximal-square','find-judge':'find-the-town-judge','two-teams':'possible-bipartition','wire-cost':'connecting-cities-with-minimum-cost','overlap-area':'rectangle-area'};
