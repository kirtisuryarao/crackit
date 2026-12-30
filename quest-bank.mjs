// Original DriveReady question bank. Expected outputs are produced by running each reference
// solution when the database is seeded, so tests and solutions cannot drift apart.
// The first three inputs of a coding problem are shown to students; the rest are used on Submit.
import {problems as starter} from './quest-data.mjs';
import {bank2,similar} from './quest-bank-2.mjs';
import {bank3,similar3} from './quest-bank-3.mjs';
import {extraSchema,extraData,sqlRows} from './quest-bank-sql.mjs';
import {quizBank} from './quest-bank-quiz.mjs';
import {designBank} from './quest-bank-design.mjs';
import {lldCode} from './quest-bank-lld.mjs';
const starterSolutions={
'positive-total':function solve(numbers) {
  let total = 0;
  for (const n of numbers) if (n > 0) total += n;
  return total;
},
'word-counts':function solve(words) {
  const counts = {};
  for (const w of words) counts[w] = (counts[w] || 0) + 1;
  return counts;
},
'running-total':function solve(numbers) {
  let total = 0;
  return numbers.map(n => (total += n));
},
'first-unique':function solve(text) {
  const counts = new Map();
  for (const c of text) counts.set(c, (counts.get(c) || 0) + 1);
  for (const c of text) if (counts.get(c) === 1) return c;
  return null;
},
'balanced-round':function solve(text) {
  let open = 0;
  for (const c of text) {
    open += c === '(' ? 1 : -1;
    if (open < 0) return false;
  }
  return open === 0;
},
'merge-values':function solve(left, right) {
  const out = [];
  let i = 0, j = 0;
  while (i < left.length || j < right.length) {
    if (j >= right.length || (i < left.length && left[i] <= right[j])) out.push(left[i++]);
    else out.push(right[j++]);
  }
  return out;
},
'longest-run':function solve(numbers) {
  let best = 0, run = 0;
  for (let i = 0; i < numbers.length; i++) {
    run = i > 0 && numbers[i] > numbers[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
},
'rotate-values':function solve(numbers, k) {
  if (!numbers.length) return [];
  const cut = numbers.length - (k % numbers.length);
  return [...numbers.slice(cut), ...numbers.slice(0, cut)];
},
'window-total':function solve(numbers, k) {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += numbers[i];
  let best = sum;
  for (let i = k; i < numbers.length; i++) {
    sum += numbers[i] - numbers[i - k];
    best = Math.max(best, sum);
  }
  return best;
},
'distinct-window':function solve(numbers, k) {
  const counts = new Map(), out = [];
  numbers.forEach((n, i) => {
    counts.set(n, (counts.get(n) || 0) + 1);
    if (i >= k) {
      const old = numbers[i - k];
      if (counts.get(old) === 1) counts.delete(old);
      else counts.set(old, counts.get(old) - 1);
    }
    if (i >= k - 1) out.push(counts.size);
  });
  return out;
},
'compress-runs':function solve(text) {
  let out = '';
  for (let i = 0; i < text.length;) {
    let j = i;
    while (text[j] === text[i]) j++;
    out += text[i] + (j - i);
    i = j;
  }
  return out;
},
'interval-union':function solve(intervals) {
  const sorted = intervals.map(x => [...x]).sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [start, end] of sorted) {
    const last = out[out.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else out.push([start, end]);
  }
  return out;
}};
const bank=[];
const add=(id,title,topic,level,description,hint,inputs,solve)=>bank.push({id,title,topic,level,description,hint,inputs,solve});

add('shift-gap','Longest idle gap','Arrays','Easy','A machine logs the minute of every job it starts, in ascending order. Return the largest number of minutes between two neighbouring entries. Return 0 when there are fewer than two entries.','Compare each entry with the one before it.',
[[[2,5,11,12]],[[7]],[[0,30,60]],[[]],[[1,1,1]],[[3,100]]],
function solve(minutes) {
  let gap = 0;
  for (let i = 1; i < minutes.length; i++) gap = Math.max(gap, minutes[i] - minutes[i - 1]);
  return gap;
});
add('seat-parity','Even roll numbers first','Arrays','Easy','Rearrange roll numbers so every even number comes before every odd number. Keep the original order inside each group and return a new array.','Collect the two groups separately, then join them.',
[[[3,8,5,2]],[[1,3]],[[4,2]],[[]],[[0,7,6,9,10]]],
function solve(rolls) {
  const even = [], odd = [];
  for (const r of rolls) (r % 2 === 0 ? even : odd).push(r);
  return [...even, ...odd];
});
add('balance-point','Balance point','Arrays','Easy','Return the smallest index where the sum of values to its left equals the sum of values to its right. The value at the index belongs to neither side. Return -1 if there is none.','Know the total first; then the right side is total minus left minus current.',
[[[2,4,1,6]],[[1,2,3]],[[5]],[[]],[[0,0,0]],[[-1,3,-1]]],
function solve(values) {
  const total = values.reduce((a, b) => a + b, 0);
  let left = 0;
  for (let i = 0; i < values.length; i++) {
    if (left === total - left - values[i]) return i;
    left += values[i];
  }
  return -1;
});
add('best-streak-sum','Strongest stretch of days','Arrays','Medium','Each number is the profit or loss for one day. Return the largest total of any run of one or more consecutive days. The input has at least one day.','At each day decide: extend the previous run, or start again here.',
[[[4,-1,2,-7,5]],[[-3,-2,-5]],[[6]],[[1,2,3]],[[-2,1,-3,4,-1,2,1,-5,4]],[[5,-9,6,-1,3]]],
function solve(days) {
  let run = days[0], best = days[0];
  for (let i = 1; i < days.length; i++) {
    run = Math.max(days[i], run + days[i]);
    best = Math.max(best, run);
  }
  return best;
});
add('others-product','Product of everyone else','Arrays','Medium','For each position return the product of all the other numbers. Do not use division. The input has at least two numbers.','Sweep once from the left and once from the right, carrying a product each way.',
[[[2,3,4]],[[5,0,2]],[[1,1]],[[0,0,3]],[[-1,2,-3,4]]],
function solve(numbers) {
  const out = Array(numbers.length).fill(1);
  let left = 1, right = 1;
  for (let i = 0; i < numbers.length; i++) { out[i] = left; left *= numbers[i]; }
  for (let i = numbers.length - 1; i >= 0; i--) { out[i] = out[i] * right + 0; right *= numbers[i]; }
  return out;
});
add('missing-token','First missing token','Arrays','Hard','Tokens should start at 1 and have no gaps. Given an unsorted array of whole numbers (possibly negative, zero or repeated), return the smallest positive number that is missing. Aim for O(n) time.','Only values from 1 to n can matter. A set of the values gives constant-time checks.',
[[[3,1,4]],[[1,2,3]],[[-5,0]],[[]],[[2,2,1]],[[7,8,9]]],
function solve(tokens) {
  const seen = new Set(tokens);
  let next = 1;
  while (seen.has(next)) next++;
  return next;
});
add('pair-budget','Two items on budget','Maps','Easy','Return the indexes [i, j] with i < j of two prices that add up to the budget. If several pairs work, choose the one with the smallest j. Return an empty array when no pair exists.','While scanning, ask whether budget minus the current price has been seen.',
[[[30,10,20],30],[[5,5],10],[[1,2],9],[[],4],[[4,1,3,2],5],[[0,0,0],0]],
function solve(prices, budget) {
  const seen = new Map();
  for (let j = 0; j < prices.length; j++) {
    const need = budget - prices[j];
    if (seen.has(need)) return [seen.get(need), j];
    if (!seen.has(prices[j])) seen.set(prices[j], j);
  }
  return [];
});
add('same-letters','Same set of letters','Maps','Easy','Return true if two lowercase words use exactly the same letters the same number of times.','Count up for the first word and down for the second.',
[['listen','silent'],['aab','abb'],['',''],['a','aa'],['drive','rived']],
function solve(first, second) {
  if (first.length !== second.length) return false;
  const counts = {};
  for (const c of first) counts[c] = (counts[c] || 0) + 1;
  for (const c of second) {
    if (!counts[c]) return false;
    counts[c]--;
  }
  return true;
});
add('letter-families','Letter families','Maps','Medium','Group words that are rearrangements of one another. List the groups in the order their first word appears, and keep input order inside each group.','Two rearrangements become the same string when their letters are sorted.',
[[['tea','pot','eat','top','ink']],[[]],[['a','a']],[['ab','ba','abc']],[['','']]],
function solve(words) {
  const groups = new Map();
  for (const w of words) {
    const key = [...w].sort().join('');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(w);
  }
  return [...groups.values()];
});
add('target-segments','Segments with an exact total','Maps','Medium','Return how many contiguous, non-empty segments of the array add up exactly to target. Values may be negative.','A segment total is the difference of two running totals. Count running totals you have seen.',
[[[1,2,1],3],[[0,0],0],[[5],2],[[],0],[[3,-1,-2,3],0],[[1,1,1,1],2]],
function solve(values, target) {
  const seen = new Map([[0, 1]]);
  let total = 0, count = 0;
  for (const v of values) {
    total += v;
    count += seen.get(total - target) || 0;
    seen.set(total, (seen.get(total) || 0) + 1);
  }
  return count;
});
add('consecutive-ids','Longest chain of IDs','Maps','Medium','Return the length of the longest chain of consecutive whole numbers that can be formed from the unsorted IDs. Repeated IDs count once.','Start counting only from an ID whose predecessor is absent.',
[[[10,4,3,11,5]],[[]],[[8,8]],[[1,3,5]],[[-1,0,1,2]]],
function solve(ids) {
  const all = new Set(ids);
  let best = 0;
  for (const id of all) {
    if (all.has(id - 1)) continue;
    let end = id;
    while (all.has(end + 1)) end++;
    best = Math.max(best, end - id + 1);
  }
  return best;
});
add('mirror-text','Mirror text','Strings','Easy','Return true if the text reads the same in both directions after ignoring case and everything except letters a-z and digits.','Clean the text first, or move two pointers past characters that do not count.',
[['Never odd or even'],['DriveReady'],[''],['A1b1a'],['?!']],
function solve(text) {
  const clean = text.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (let i = 0, j = clean.length - 1; i < j; i++, j--) if (clean[i] !== clean[j]) return false;
  return true;
});
add('shared-start','Shared beginning','Strings','Easy','Return the longest beginning shared by every word. Return an empty string if there is none or the list is empty.','Shorten a candidate until each word starts with it.',
[[['place','plan','plate']],[['cat','dog']],[[]],[['solo']],[['ab','a']]],
function solve(words) {
  if (!words.length) return '';
  let start = words[0];
  for (const w of words) while (!w.startsWith(start)) start = start.slice(0, -1);
  return start;
});
add('reverse-word-order','Reverse the sentence','Strings','Easy','Return the words of a sentence in reverse order, separated by single spaces. Ignore extra spaces anywhere in the input.','Split on runs of spaces and drop empty pieces.',
[['practice makes progress'],['  hello   world '],[''],['one'],['a b c d']],
function solve(sentence) {
  return sentence.split(' ').filter(Boolean).reverse().join(' ');
});
add('longest-mirror','Longest mirror inside text','Strings','Medium','Return the longest contiguous part of the text that reads the same both ways. If there is a tie, return the one that starts first.','Every mirror has a centre: a character or the gap between two characters.',
[['xabay'],['abba'],['abc'],[''],['aaaa'],['forgeeksskeegfor']],
function solve(text) {
  let best = '';
  for (let centre = 0; centre < text.length; centre++) {
    for (const width of [0, 1]) {
      let i = centre, j = centre + width;
      while (i >= 0 && j < text.length && text[i] === text[j]) { i--; j++; }
      if (j - i - 1 > best.length) best = text.slice(i + 1, j);
    }
  }
  return best;
});
add('version-order','Compare version numbers','Strings','Medium','Compare two versions such as "1.4.2" and "1.10". Return 1 if the first is newer, -1 if it is older, or 0 if they are equal. Missing parts count as zero.','Compare numbers, not text: 10 is greater than 4.',
[['1.4.2','1.10'],['2.0','2'],['3.1','3.0.9'],['1.01','1.1'],['0.0.1','0']],
function solve(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
});
add('sorted-pair','Pair in a sorted list','Two pointers','Easy','The list is sorted ascending. Return true if two different positions hold values that add up to target. Use constant extra space.','Start at both ends. The sum tells you which end to move.',
[[[1,3,4,8],11],[[1,2],5],[[],0],[[4,4],8],[[-3,0,2,9],-1]],
function solve(values, target) {
  let i = 0, j = values.length - 1;
  while (i < j) {
    const sum = values[i] + values[j];
    if (sum === target) return true;
    if (sum < target) i++;
    else j--;
  }
  return false;
});
add('zero-sum-trios','Trios that cancel out','Two pointers','Medium','Return every distinct trio of values [a, b, c] with a <= b <= c that adds to zero, taken from three different positions. Order the trios by a, then b.','Sort, fix the first value, then use two pointers. Skip equal neighbours.',
[[[-2,0,1,1,2]],[[0,0,0,0]],[[1,2,3]],[[]],[[-4,-1,-1,0,1,2]]],
function solve(values) {
  const v = [...values].sort((a, b) => a - b), out = [];
  for (let i = 0; i < v.length - 2; i++) {
    if (i && v[i] === v[i - 1]) continue;
    let j = i + 1, k = v.length - 1;
    while (j < k) {
      const sum = v[i] + v[j] + v[k];
      if (sum < 0) j++;
      else if (sum > 0) k--;
      else {
        out.push([v[i], v[j], v[k]]);
        while (v[j] === v[j + 1]) j++;
        j++; k--;
      }
    }
  }
  return out;
});
add('billboard-water','Widest tank','Two pointers','Medium','Vertical walls stand one metre apart with the given heights. Pick two walls to hold water between them and return the greatest area: distance multiplied by the shorter wall. Fewer than two walls hold 0.','Start with the outermost walls and move the shorter one inward.',
[[[3,1,2,4]],[[5]],[[2,2]],[[]],[[1,8,6,2,5,4,8,3,7]]],
function solve(walls) {
  let i = 0, j = walls.length - 1, best = 0;
  while (i < j) {
    best = Math.max(best, (j - i) * Math.min(walls[i], walls[j]));
    if (walls[i] < walls[j]) i++;
    else j--;
  }
  return best;
});
add('terrace-rain','Rain on the terraces','Two pointers','Hard','Each number is the height of a terrace one metre wide. Return how many units of rain stay trapped between terraces after a storm.','Water above a terrace depends on the lower of the tallest terraces on its two sides.',
[[[3,0,2]],[[1,2,3]],[[4,1,1,4]],[[]],[[0,1,0,2,1,0,1,3,2,1,2,1]]],
function solve(heights) {
  let i = 0, j = heights.length - 1, left = 0, right = 0, water = 0;
  while (i < j) {
    if (heights[i] < heights[j]) {
      left = Math.max(left, heights[i]);
      water += left - heights[i++];
    } else {
      right = Math.max(right, heights[j]);
      water += right - heights[j--];
    }
  }
  return water;
});
add('fresh-stretch','Longest stretch without repeats','Sliding window','Medium','Return the length of the longest contiguous part of the text in which no character repeats.','When a character repeats inside the window, move the start just past its previous position.',
[['placement'],['aaaa'],[''],['abcabcbb'],['abba']],
function solve(text) {
  const last = new Map();
  let start = 0, best = 0;
  for (let i = 0; i < text.length; i++) {
    if (last.has(text[i])) start = Math.max(start, last.get(text[i]) + 1);
    last.set(text[i], i);
    best = Math.max(best, i - start + 1);
  }
  return best;
});
add('shortest-target','Shortest segment reaching a goal','Sliding window','Medium','All values are positive. Return the length of the shortest contiguous segment whose total is at least goal, or 0 if there is none.','Grow the window to reach the goal, then shrink it while the goal still holds.',
[[[2,3,1,2,4,3],7],[[1,1],5],[[9],9],[[],1],[[1,4,4],4]],
function solve(values, goal) {
  let start = 0, sum = 0, best = Infinity;
  for (let end = 0; end < values.length; end++) {
    sum += values[end];
    while (sum >= goal) {
      best = Math.min(best, end - start + 1);
      sum -= values[start++];
    }
  }
  return best === Infinity ? 0 : best;
});
add('cover-letters','Smallest cover','Sliding window','Hard','Return the shortest contiguous part of text that contains every character of need, including repeats. If there is a tie, return the earliest. Return an empty string if impossible or if need is empty.','Track how many required characters are still missing while the window moves.',
[['xaybzcab','abc'],['aa','aaa'],['drive','r'],['','a'],['ADOBECODEBANC','ABC']],
function solve(text, need) {
  if (!need) return '';
  const want = new Map();
  for (const c of need) want.set(c, (want.get(c) || 0) + 1);
  let missing = need.length, start = 0, best = '';
  for (let end = 0; end < text.length; end++) {
    const c = text[end];
    if (want.has(c)) { if (want.get(c) > 0) missing--; want.set(c, want.get(c) - 1); }
    while (missing === 0) {
      if (!best || end - start + 1 < best.length) best = text.slice(start, end + 1);
      const d = text[start++];
      if (want.has(d)) { want.set(d, want.get(d) + 1); if (want.get(d) > 0) missing++; }
    }
  }
  return best;
});
add('mixed-brackets','Mixed brackets','Stacks','Easy','Return true if every (, [ and { is closed by the matching bracket in the right order. The text contains only brackets.','Push opening brackets. Each closing bracket must match the top.',
[['([]{})'],['(]'],['(('],[''],['{[()]}[]'],[')']],
function solve(text) {
  const pairs = { ')': '(', ']': '[', '}': '{' }, stack = [];
  for (const c of text) {
    if (!pairs[c]) stack.push(c);
    else if (stack.pop() !== pairs[c]) return false;
  }
  return stack.length === 0;
});
add('next-warmer','Days until warmer','Stacks','Medium','For each day return how many days pass until a strictly warmer day, or 0 if none follows.','Keep a stack of days still waiting for a warmer one.',
[[[20,22,19,25]],[[30,20]],[[5]],[[]],[[10,10,11]]],
function solve(temps) {
  const out = Array(temps.length).fill(0), waiting = [];
  temps.forEach((t, day) => {
    while (waiting.length && temps[waiting[waiting.length - 1]] < t) {
      const d = waiting.pop();
      out[d] = day - d;
    }
    waiting.push(day);
  });
  return out;
});
add('postfix-calc','Postfix calculator','Stacks','Medium','Evaluate a valid list of postfix tokens. Tokens are whole numbers or one of + - * /. Division drops the fractional part, towards zero.','Numbers go on the stack. An operator takes the top two, second-from-top first.',
[[['2','3','+','4','*']],[['7','2','/']],[['5']],[['-7','2','/']],[['4','13','5','/','+']]],
function solve(tokens) {
  const stack = [];
  for (const t of tokens) {
    if (!['+', '-', '*', '/'].includes(t)) { stack.push(Number(t)); continue; }
    const b = stack.pop(), a = stack.pop();
    stack.push(t === '+' ? a + b : t === '-' ? a - b : t === '*' ? a * b : Math.trunc(a / b));
  }
  return stack[0];
});
add('poster-area','Largest poster','Stacks','Hard','Panels one metre wide stand side by side with the given heights. Return the area of the largest rectangular poster that fits entirely on neighbouring panels.','Keep panel indexes with increasing heights. A lower panel fixes the right edge of taller ones.',
[[[2,1,5,6,2,3]],[[4]],[[2,2,2]],[[]],[[5,4,3,2,1]]],
function solve(heights) {
  const stack = [];
  let best = 0;
  for (let i = 0; i <= heights.length; i++) {
    const h = i === heights.length ? 0 : heights[i];
    while (stack.length && heights[stack[stack.length - 1]] >= h) {
      const top = heights[stack.pop()];
      const left = stack.length ? stack[stack.length - 1] + 1 : 0;
      best = Math.max(best, top * (i - left));
    }
    stack.push(i);
  }
  return best;
});
add('find-slot','Find the slot','Binary search','Easy','The array is sorted ascending with no repeats. Return the index of target, or the index where it should be inserted to keep the order. Use O(log n) time.','Look for the first position whose value is at least the target.',
[[[1,4,7],4],[[1,4,7],5],[[],3],[[2],9],[[2,6,8,10],1]],
function solve(values, target) {
  let low = 0, high = values.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (values[mid] < target) low = mid + 1;
    else high = mid;
  }
  return low;
});
add('value-range','First and last position','Binary search','Medium','The array is sorted ascending. Return [first, last] positions of target, or [-1, -1] if it is absent. Use O(log n) time.','Run the same lower-bound search twice: for target and for target + 1.',
[[[1,2,2,2,5],2],[[1,3],2],[[7],7],[[],1],[[4,4,4,4],4]],
function solve(values, target) {
  const bound = t => {
    let low = 0, high = values.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (values[mid] < t) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const first = bound(target);
  return values[first] === target ? [first, bound(target + 1) - 1] : [-1, -1];
});
add('rotated-lookup','Search a rotated list','Binary search','Medium','A sorted list without repeats was cut at some point and the two parts were swapped. Return the index of target or -1. Use O(log n) time.','At least one half around the middle is always in order.',
[[[6,8,1,3,4],3],[[6,8,1,3,4],7],[[1],1],[[],5],[[2,1],1]],
function solve(values, target) {
  let low = 0, high = values.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (values[mid] === target) return mid;
    if (values[low] <= values[mid]) {
      if (values[low] <= target && target < values[mid]) high = mid - 1;
      else low = mid + 1;
    } else if (values[mid] < target && target <= values[high]) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
});
add('delivery-capacity','Smallest delivery van','Binary search','Medium','Parcels must be loaded in order, and one van makes one trip a day. Return the smallest capacity that delivers every parcel within the given number of days. There is at least one parcel and one day.','If a capacity works, every larger one works too. Search the answer itself.',
[[[3,2,2,4,1,4],3],[[5,5],1],[[9],4],[[1,2,3,4,5,6,7,8,9,10],5],[[1,1,1],3]],
function solve(weights, days) {
  let low = Math.max(...weights), high = weights.reduce((a, b) => a + b, 0);
  while (low < high) {
    const mid = (low + high) >> 1;
    let used = 1, load = 0;
    for (const w of weights) {
      if (load + w > mid) { used++; load = 0; }
      load += w;
    }
    if (used <= days) high = mid;
    else low = mid + 1;
  }
  return low;
});
add('meeting-rooms','Interview rooms needed','Sorting','Medium','Each interview is [start, end). Return the smallest number of rooms needed so that no two interviews in a room overlap. A room is free again exactly at the end time.','Sort starts and ends separately and sweep through time.',
[[[[9,10],[9,11],[10,12]]],[[]],[[[1,2],[2,3]]],[[[1,5],[2,6],[3,7]]],[[[5,8],[1,3]]]],
function solve(interviews) {
  const starts = interviews.map(x => x[0]).sort((a, b) => a - b);
  const ends = interviews.map(x => x[1]).sort((a, b) => a - b);
  let rooms = 0, freed = 0;
  for (const s of starts) {
    if (freed < ends.length && ends[freed] <= s) freed++;
    else rooms++;
  }
  return rooms;
});
add('rank-list','Merit list','Sorting','Easy','Each student is [name, score]. Return the names ordered by highest score first; equal scores are ordered alphabetically.','A comparator can fall back to a second rule when the first is equal.',
[[[['Asha',80],['Dev',91],['Bina',80]]],[[]],[[['Zed',1]]],[[['b',5],['a',5],['c',6]]]],
function solve(students) {
  return [...students].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(s => s[0]);
});
add('frequent-skills','Most requested skills','Sorting','Medium','Return the k skills that appear most often, most frequent first. Break ties alphabetically. k is never larger than the number of different skills.','Count first, then sort the different skills by count and name.',
[[['sql','java','sql','css','java','sql'],2],[['a'],1],[['b','a'],2],[['x','y','y','z','z'],2],[[],0]],
function solve(skills, k) {
  const counts = new Map();
  for (const s of skills) counts.set(s, (counts.get(s) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, k).map(x => x[0]);
});
add('stair-ways','Ways up the stairs','Dynamic programming','Easy','You may climb 1 or 2 steps at a time. Return how many different ways reach step n. There is one way to stay at step 0.','The last move came from step n-1 or step n-2.',
[[3],[0],[5],[1],[30]],
function solve(n) {
  let a = 1, b = 1;
  for (let i = 0; i < n; i++) [a, b] = [b, a + b];
  return a;
});
add('fewest-notes','Fewest notes','Dynamic programming','Medium','You have unlimited notes of each value. Return the fewest notes that make the amount exactly, or -1 if impossible.','Build the best answer for every smaller amount first.',
[[[1,5,8],10],[[4],6],[[2],0],[[1,3,4],6],[[5,10],30]],
function solve(notes, amount) {
  const best = Array(amount + 1).fill(Infinity);
  best[0] = 0;
  for (let a = 1; a <= amount; a++)
    for (const n of notes) if (n <= a) best[a] = Math.min(best[a], best[a - n] + 1);
  return best[amount] === Infinity ? -1 : best[amount];
});
add('no-neighbours','Skip the neighbours','Dynamic programming','Medium','Each stall offers a reward, but you may not collect from two neighbouring stalls. Return the greatest total reward. Rewards are not negative.','For each stall keep the better of taking it or skipping it.',
[[[2,7,9,3,1]],[[5]],[[]],[[4,1,1,4]],[[1,2,3,1]]],
function solve(rewards) {
  let take = 0, skip = 0;
  for (const r of rewards) [take, skip] = [skip + r, Math.max(skip, take)];
  return Math.max(take, skip);
});
add('rising-picks','Longest rising selection','Dynamic programming','Medium','Pick values from left to right, skipping any you like, so that they strictly increase. Return the greatest number of values you can pick.','For each value, extend the best selection ending at a smaller earlier value.',
[[[5,1,4,2,3]],[[3,3]],[[]],[[10,9,2,5,3,7,101,18]],[[1,2,3]]],
function solve(values) {
  const tails = [];
  for (const v of values) {
    let i = 0;
    while (i < tails.length && tails[i] < v) i++;
    tails[i] = v;
  }
  return tails.length;
});
add('common-order','Longest common order','Dynamic programming','Medium','Return the length of the longest sequence of characters that appears in both texts in the same order, not necessarily next to each other.','Compare prefixes: matching ends add one, otherwise drop one end.',
[['drive','ready'],['abc','def'],['same','same'],['','x'],['AGGTAB','GXTXAYB']],
function solve(a, b) {
  let row = Array(b.length + 1).fill(0);
  for (const c of a) {
    const next = [0];
    for (let j = 1; j <= b.length; j++) next[j] = c === b[j - 1] ? row[j - 1] + 1 : Math.max(row[j], next[j - 1]);
    row = next;
  }
  return row[b.length];
});
add('edit-steps','Steps to edit a word','Dynamic programming','Hard','One step inserts, removes or replaces one character. Return the fewest steps that turn the first word into the second.','Solve it for every pair of prefixes.',
[['cat','cart'],['ab','ab'],['','abc'],['kitten','sitting'],['flaw','lawn']],
function solve(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = a[i - 1] === b[j - 1] ? row[j - 1] : 1 + Math.min(row[j - 1], row[j], next[j - 1]);
    row = next;
  }
  return row[b.length];
});
add('grid-paths','Paths around blocked cells','Dynamic programming','Medium','A grid holds 0 for free and 1 for blocked. Moving only right or down, return how many paths lead from the top-left to the bottom-right cell. The grid has at least one cell.','Paths into a cell are the paths from above plus the paths from the left.',
[[[[0,0],[0,0]]],[[[0,1],[1,0]]],[[[0]]],[[[1]]],[[[0,0,0],[0,1,0],[0,0,0]]]],
function solve(grid) {
  const row = Array(grid[0].length).fill(0);
  row[0] = 1;
  for (const cells of grid)
    for (let c = 0; c < cells.length; c++) {
      if (cells[c]) row[c] = 0;
      else if (c) row[c] += row[c - 1];
    }
  return row[row.length - 1];
});
add('count-islands','Count the islands','Graphs','Medium','A map holds 1 for land and 0 for water. Land cells joined up, down, left or right form one island. Return the number of islands.','Visit a whole island the first time you touch it.',
[[[[1,1,0],[0,0,1]]],[[[0]]],[[]],[[[1,0],[0,1]]],[[[1,1],[1,1]]]],
function solve(map) {
  const seen = map.map(r => r.map(() => false));
  let islands = 0;
  for (let r = 0; r < map.length; r++) for (let c = 0; c < map[r].length; c++) {
    if (!map[r][c] || seen[r][c]) continue;
    islands++;
    const stack = [[r, c]];
    seen[r][c] = true;
    while (stack.length) {
      const [y, x] = stack.pop();
      for (const [a, b] of [[y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]])
        if (map[a]?.[b] && !seen[a][b]) { seen[a][b] = true; stack.push([a, b]); }
    }
  }
  return islands;
});
add('course-order','Can every course be taken?','Graphs','Medium','Courses are numbered 0 to n-1. Each rule [a, b] means course b must be finished before course a. Return true if all courses can be completed.','Repeatedly take courses that have no unfinished prerequisite.',
[[2,[[1,0]]],[2,[[1,0],[0,1]]],[1,[]],[4,[[1,0],[2,1],[3,2]]],[3,[[0,1],[1,2],[2,0]]]],
function solve(n, rules) {
  const waiting = Array(n).fill(0), next = Array.from({ length: n }, () => []);
  for (const [a, b] of rules) { waiting[a]++; next[b].push(a); }
  const ready = [];
  waiting.forEach((w, i) => { if (!w) ready.push(i); });
  let done = 0;
  while (ready.length) {
    done++;
    for (const c of next[ready.pop()]) if (--waiting[c] === 0) ready.push(c);
  }
  return done === n;
});
add('fewest-hops','Fewest bus changes','Graphs','Medium','Stops are numbered 0 to n-1 and each road [a, b] works in both directions. Return the fewest roads needed from start to finish, or -1 if unreachable.','Breadth-first search reaches stops in order of distance.',
[[4,[[0,1],[1,2],[0,3],[3,2]],0,2],[3,[[0,1]],0,2],[1,[],0,0],[5,[[0,1],[1,2],[2,3],[3,4],[0,4]],0,3]],
function solve(n, roads, start, finish) {
  const next = Array.from({ length: n }, () => []);
  for (const [a, b] of roads) { next[a].push(b); next[b].push(a); }
  const distance = Array(n).fill(-1), queue = [start];
  distance[start] = 0;
  for (let i = 0; i < queue.length; i++)
    for (const s of next[queue[i]]) if (distance[s] < 0) { distance[s] = distance[queue[i]] + 1; queue.push(s); }
  return distance[finish];
});
add('cheapest-route','Cheapest route','Graphs','Hard','Cities are numbered 0 to n-1. Each one-way road is [from, to, cost] with a non-negative cost. Return the lowest total cost from start to finish, or -1 if there is no route.','Dijkstra: always settle the unsettled city with the lowest known cost.',
[[3,[[0,1,5],[1,2,2],[0,2,9]],0,2],[2,[],0,1],[1,[],0,0],[4,[[0,1,1],[1,3,10],[0,2,4],[2,3,1]],0,3]],
function solve(n, roads, start, finish) {
  const cost = Array(n).fill(Infinity), settled = Array(n).fill(false);
  cost[start] = 0;
  for (;;) {
    let city = -1;
    for (let i = 0; i < n; i++) if (!settled[i] && cost[i] < Infinity && (city < 0 || cost[i] < cost[city])) city = i;
    if (city < 0) break;
    settled[city] = true;
    for (const [a, b, c] of roads) if (a === city) cost[b] = Math.min(cost[b], cost[city] + c);
  }
  return cost[finish] === Infinity ? -1 : cost[finish];
});
add('tree-depth','Depth of a tree','Trees','Easy','A tree node is null or [value, left, right]. Return the number of nodes on the longest path from the root down to a leaf. An empty tree has depth 0.','A tree is one deeper than its deeper side.',
[[[1,[2,null,null],null]],[null],[[7,null,null]],[[1,[2,[3,null,null],null],[4,null,null]]]],
function solve(tree) {
  if (!tree) return 0;
  return 1 + Math.max(solve(tree[1]), solve(tree[2]));
});
add('tree-levels','Read a tree level by level','Trees','Medium','A tree node is null or [value, left, right]. Return one array of values per level, from the top down and left to right.','Process the current level fully while collecting the next one.',
[[[1,[2,null,null],[3,null,null]]],[null],[[5,null,null]],[[1,[2,null,[4,null,null]],[3,null,null]]]],
function solve(tree) {
  const out = [];
  let level = tree ? [tree] : [];
  while (level.length) {
    out.push(level.map(n => n[0]));
    level = level.flatMap(n => [n[1], n[2]]).filter(Boolean);
  }
  return out;
});
add('valid-search-tree','Is it a search tree?','Trees','Medium','A tree node is null or [value, left, right]. Return true if every value is greater than all values in its left side and less than all values in its right side.','Pass the allowed range down. Checking only the direct children is not enough.',
[[[5,[3,null,null],[8,null,null]]],[[5,[6,null,null],null]],[null],[[5,[3,null,[6,null,null]],[8,null,null]]],[[2,[2,null,null],null]]],
function solve(tree, low = -Infinity, high = Infinity) {
  if (!tree) return true;
  const [value, left, right] = tree;
  return value > low && value < high && solve(left, low, value) && solve(right, value, high);
});
add('all-subsets','Every team selection','Backtracking','Medium','Return every possible selection of the given different names, including nobody. Order the selections by size, then by the input positions of their members.','Each name is either in or out. Sort the results at the end.',
[[['A','B']],[[]],[['x']],[['p','q','r']]],
function solve(names) {
  const out = [];
  const build = (start, chosen, size) => {
    if (chosen.length === size) { out.push(chosen); return; }
    for (let i = start; i < names.length; i++) build(i + 1, [...chosen, names[i]], size);
  };
  for (let size = 0; size <= names.length; size++) build(0, [], size);
  return out;
});
add('queen-count','Peaceful queens','Backtracking','Hard','Return how many ways n queens can be placed on an n by n board so that none attacks another. n is from 1 to 8.','Place one queen per row. Track used columns and both diagonals.',
[[4],[1],[2],[6],[8]],
function solve(n) {
  const cols = new Set(), down = new Set(), up = new Set();
  const place = row => {
    if (row === n) return 1;
    let ways = 0;
    for (let c = 0; c < n; c++) {
      if (cols.has(c) || down.has(row - c) || up.has(row + c)) continue;
      cols.add(c); down.add(row - c); up.add(row + c);
      ways += place(row + 1);
      cols.delete(c); down.delete(row - c); up.delete(row + c);
    }
    return ways;
  };
  return place(0);
});
const points={Easy:10,Medium:25,Hard:50},minutes={Easy:20,Medium:35,Hard:50};
function signature(fn){return fn.toString().split('{')[0].trim().replace(/\s*=\s*-?Infinity/g,'');}
// valid-search-tree uses helper parameters, so students get the simple signature.
const signatureOverrides={'valid-search-tree':'function solve(tree)'};
function coding(){
  const fromStarter=starter.map(p=>{const solve=starterSolutions[p.id];const extra={'positive-total':[[[0,0]],[[100,-1,1]]],'word-counts':[[['A','a']]],'running-total':[[[-1,-1]]],'first-unique':[['zxz']],'balanced-round':[['()(']],'merge-values':[[[-5,0],[-6,9]]],'longest-run':[[[2,2,2]]],'rotate-values':[[[1,2,3],3]],'window-total':[[[1,2,3],3],[[4,-9,8,1],2]],'distinct-window':[[[1,2,3,1],4]],'compress-runs':[['zzzz']],'interval-union':[[[[1,9],[2,3]]],[[[1,2],[2,4]]]]}[p.id]||[];return {...p,inputs:[...p.tests.map(t=>t.args),...extra],solve};});
  return [...fromStarter,...bank,...bank2,...bank3].map(p=>({id:p.id,similar:similar[p.id]||similar3[p.id]||'',category:'DSA',language:'javascript',title:p.title,topic:p.topic,level:p.level,description:p.description,hint:p.hint,points:points[p.level],minutes:minutes[p.level],starter:`${signatureOverrides[p.id]||p.signature||signature(p.solve)} {\n  // Write your solution here.\n  \n}\n`,solution:p.solve.toString(),tests:p.inputs.map((args,i)=>({args,expected:p.solve(...structuredClone(args)),hidden:i>=3}))}));
}
// SQL practice. Set A is shown to students; set B is only used when they submit.
export const sqlSchema=`CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, branch TEXT, cgpa REAL);
CREATE TABLE companies (id INTEGER PRIMARY KEY, name TEXT, city TEXT);
CREATE TABLE offers (id INTEGER PRIMARY KEY, student_id INTEGER, company_id INTEGER, ctc REAL, status TEXT);
${extraSchema}`;
export const sqlDatasets={
a:`INSERT INTO students VALUES (1,'Asha','CSE',8.9),(2,'Bilal','IT',7.4),(3,'Chitra','CSE',9.3),(4,'Dev','MECH',6.8),(5,'Esha','IT',8.1);
INSERT INTO companies VALUES (1,'Northwind','Pune'),(2,'Bluepeak','Mumbai'),(3,'Quanta','Pune'),(4,'Harbor','Delhi');
INSERT INTO offers VALUES (1,1,1,12.0,'Accepted'),(2,1,2,10.5,'Declined'),(3,3,2,18.0,'Accepted'),(4,5,1,9.0,'Offered'),(5,2,3,7.5,'Accepted'),(6,3,1,14.0,'Declined');
${extraData.a}`,
b:`INSERT INTO students VALUES (1,'Farah','CSE',7.9),(2,'Gaurav','ECE',8.8),(3,'Hema','ECE',8.8),(4,'Imran','CSE',9.1),(5,'Jaya','MECH',7.0),(6,'Kunal','IT',6.2);
INSERT INTO companies VALUES (1,'Vertex','Delhi'),(2,'Orchid','Pune'),(3,'Lumen','Chennai');
INSERT INTO offers VALUES (1,2,1,11.0,'Accepted'),(2,3,1,11.0,'Accepted'),(3,4,2,20.0,'Offered'),(4,4,1,16.0,'Declined'),(5,1,2,8.0,'Accepted');
${extraData.b}`};
const sql=(id,title,topic,level,description,hint,solution)=>({id,category:'SQL',language:'sql',title,topic,level,description,hint,points:points[level],minutes:minutes[level],starter:'-- Write one SELECT statement.\nSELECT ',solution,tests:[{args:['a'],hidden:false},{args:['b'],hidden:true}]});
const sqlProblems=[
sql('sql-high-cgpa','Students above 8','Filtering','Easy','List the name and cgpa of students whose cgpa is above 8, highest cgpa first, then by name.','WHERE filters rows; ORDER BY can take two columns.','SELECT name, cgpa FROM students WHERE cgpa > 8 ORDER BY cgpa DESC, name;'),
sql('sql-pune-companies','Companies in Pune','Filtering','Easy','List the names of companies located in Pune in alphabetical order.','Compare city with a text value in single quotes.',"SELECT name FROM companies WHERE city = 'Pune' ORDER BY name;"),
sql('sql-top-three','Top three students','Sorting and limits','Easy','Return the names of the three students with the highest cgpa. Break ties by name.','Sort first, then LIMIT.','SELECT name FROM students ORDER BY cgpa DESC, name LIMIT 3;'),
sql('sql-branch-count','Students in each branch','Grouping','Easy','Return each branch and its number of students, ordered by branch.','GROUP BY makes one row for each branch.','SELECT branch, COUNT(*) FROM students GROUP BY branch ORDER BY branch;'),
sql('sql-strong-branches','Strong branches','Grouping','Medium','Return each branch with an average cgpa above 8 and that average rounded to 2 decimals, ordered by branch.','Conditions on a group belong in HAVING.','SELECT branch, ROUND(AVG(cgpa), 2) FROM students GROUP BY branch HAVING AVG(cgpa) > 8 ORDER BY branch;'),
sql('sql-accepted-list','Who accepted what','Joins','Easy','For each accepted offer return the student name, company name and ctc, ordered by student name.','Join offers to both other tables by id.',"SELECT s.name, c.name, o.ctc FROM offers o JOIN students s ON s.id = o.student_id JOIN companies c ON c.id = o.company_id WHERE o.status = 'Accepted' ORDER BY s.name;"),
sql('sql-no-offers','Students without offers','Joins','Medium','List the names of students who have no offer at all, in alphabetical order.','A LEFT JOIN keeps students with no match; the offer columns are then NULL.','SELECT s.name FROM students s LEFT JOIN offers o ON o.student_id = s.id WHERE o.id IS NULL ORDER BY s.name;'),
sql('sql-company-offers','Offers made by every company','Joins','Medium','Return every company name and the number of offers it made, including companies with 0. Order by most offers first, then name.','Count a column from offers, not *, so missing rows count as 0.','SELECT c.name, COUNT(o.id) FROM companies c LEFT JOIN offers o ON o.company_id = c.id GROUP BY c.id, c.name ORDER BY COUNT(o.id) DESC, c.name;'),
sql('sql-best-offer','Best offer for each student','Grouping','Medium','For each student with at least one offer return the name and highest ctc, ordered by highest ctc first, then name.','Join, group by student, then take MAX.','SELECT s.name, MAX(o.ctc) FROM students s JOIN offers o ON o.student_id = s.id GROUP BY s.id, s.name ORDER BY MAX(o.ctc) DESC, s.name;'),
sql('sql-above-average','Above their branch average','Subqueries','Medium','List the names of students whose cgpa is higher than the average of their own branch, in alphabetical order.','A subquery can refer to the branch of the outer row.','SELECT s.name FROM students s WHERE s.cgpa > (SELECT AVG(x.cgpa) FROM students x WHERE x.branch = s.branch) ORDER BY s.name;'),
sql('sql-branch-rank','Rank inside each branch','Window functions','Hard','Return branch, name and rank by cgpa inside the branch, where 1 is the highest and equal scores share a rank. Order by branch, rank, then name.','RANK() OVER (PARTITION BY ... ORDER BY ...).','SELECT branch, name, RANK() OVER (PARTITION BY branch ORDER BY cgpa DESC) AS place FROM students ORDER BY branch, place, name;'),
sql('sql-acceptance-rate','Acceptance rate','Conditional totals','Hard','For each company that made an offer return its name and the percentage of its offers that were accepted, rounded to 1 decimal. Order by percentage, highest first, then name.','Add up a CASE that is 1 for accepted and 0 otherwise. Multiply by 100.0 to avoid whole-number division.',"SELECT c.name, ROUND(100.0 * SUM(CASE WHEN o.status = 'Accepted' THEN 1 ELSE 0 END) / COUNT(*), 1) AS rate FROM companies c JOIN offers o ON o.company_id = c.id GROUP BY c.id, c.name ORDER BY rate DESC, c.name;")];
export const questBank=[...coding(),...sqlProblems,...sqlRows.map(r=>sql(...r)),...quizBank.map(p=>({...p,points:{Easy:5,Medium:10,Hard:15}[p.level],minutes:2})),...designBank,...lldCode];
