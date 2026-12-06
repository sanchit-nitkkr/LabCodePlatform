import { codeFor as liveCodeFor, SNIPPETS as LIVE, type Snippet } from '../../sessions/mock/live-content'

/* Illustrative Java solutions for the problems used in completed labs, each with the typical mistake students make.
   Prototype content only: the full product would store each student's real submissions. */
const J = (s: string) => s.split('\n')
const MORE: Record<string, Snippet> = {
  'LC-101': { bug: { match: 'int mid = (lo + hi) / 2;', replace: 'int mid = (lo + hi) / 2 + 1;', note: 'Skewing the midpoint can skip the target or loop forever on small ranges.' }, lines: J(`public class Main {
    static int search(int[] a, int key) {
        int lo = 0, hi = a.length - 1;
        while (lo <= hi) {
            int mid = (lo + hi) / 2;
            if (a[mid] == key) return mid;
            if (a[mid] < key) lo = mid + 1;
            else hi = mid - 1;
        }
        return -1;
    }
}`) },
  'LC-116': { bug: { match: 'seen.put(a[i], i);', replace: '', note: 'Values are never stored, so no earlier index is ever found.' }, lines: J(`import java.util.*;

public class Main {
    static int[] twoSum(int[] a, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < a.length; i++) {
            Integer j = seen.get(target - a[i]);
            if (j != null) return new int[] { j, i };
            seen.put(a[i], i);
        }
        return new int[0];
    }
}`) },
  'LC-109': { bug: { match: 'memo[n] = fib(n - 1) + fib(n - 2);', replace: 'return fib(n - 1) + fib(n - 2);', note: 'Without storing results the recursion recomputes subproblems and times out for larger n.' }, lines: J(`public class Main {
    static long[] memo = new long[91];

    static long fib(int n) {
        if (n < 2) return n;
        if (memo[n] != 0) return memo[n];
        memo[n] = fib(n - 1) + fib(n - 2);
        return memo[n];
    }
}`) },
  'LC-104': { bug: { match: 'cur = cur.next;', replace: 'cur = cur.next.next;', note: 'Skipping a node means odd-length lists end with a NullPointerException.' }, lines: J(`public class Main {
    static class Node { int val; Node next; Node(int v) { val = v; } }

    static int length(Node head) {
        int count = 0;
        Node cur = head;
        while (cur != null) {
            count++;
            cur = cur.next;
        }
        return count;
    }
}`) },
  'LC-114': { bug: { match: 'if (st.isEmpty()) return false;', replace: '', note: 'Popping from an empty stack throws when a closing bracket comes first.' }, lines: J(`import java.util.*;

public class Main {
    static boolean valid(String s) {
        Deque<Character> st = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if ("([{".indexOf(c) >= 0) { st.push(c); continue; }
            if (st.isEmpty()) return false;
            char o = st.pop();
            if ("([{".indexOf(o) != ")]}".indexOf(c)) return false;
        }
        return st.isEmpty();
    }
}`) },
  'LC-103': { bug: { match: 'if (mins.isEmpty() || x <= mins.peek()) mins.push(x);', replace: 'if (mins.isEmpty() || x < mins.peek()) mins.push(x);', note: 'Duplicate minimums are not tracked, so popping one makes getMin wrong.' }, lines: J(`import java.util.*;

public class Main {
    Deque<Integer> data = new ArrayDeque<>(), mins = new ArrayDeque<>();

    void push(int x) {
        data.push(x);
        if (mins.isEmpty() || x <= mins.peek()) mins.push(x);
    }
    void pop() { if (data.pop().equals(mins.peek())) mins.pop(); }
    int getMin() { return mins.peek(); }
}`) },
  'LC-105': { bug: { match: 'table[idx(key)].add(key);', replace: 'table[idx(key)] = new LinkedList<>(List.of(key));', note: 'Replacing the bucket drops every other key that hashed to the same slot.' }, lines: J(`import java.util.*;

public class Main {
    static LinkedList<Integer>[] table = new LinkedList[101];
    static int idx(int key) { return Math.floorMod(key, table.length); }

    static void insert(int key) {
        if (table[idx(key)] == null) table[idx(key)] = new LinkedList<>();
        if (!table[idx(key)].contains(key)) table[idx(key)].add(key);
    }
    static boolean contains(int key) {
        return table[idx(key)] != null && table[idx(key)].contains(key);
    }
}`) },
  'LC-113': { bug: { match: 'Arrays.sort(cs);', replace: '', note: 'Without sorting the characters, anagrams produce different keys and are never grouped.' }, lines: J(`import java.util.*;

public class Main {
    static List<List<String>> group(String[] words) {
        Map<String, List<String>> m = new HashMap<>();
        for (String w : words) {
            char[] cs = w.toCharArray();
            Arrays.sort(cs);
            m.computeIfAbsent(new String(cs), k -> new ArrayList<>()).add(w);
        }
        return new ArrayList<>(m.values());
    }
}`) },
  'LC-118': { bug: { match: 'inorder(n.left, out);', replace: 'inorder(n.right, out);', note: 'Visiting the right subtree first produces a descending order instead of ascending.' }, lines: J(`import java.util.*;

public class Main {
    static class Node { int val; Node left, right; }

    static void inorder(Node n, List<Integer> out) {
        if (n == null) return;
        inorder(n.left, out);
        out.add(n.val);
        inorder(n.right, out);
    }
}`) },
  'LC-107': { bug: { match: 'inv += mid - i + 1;', replace: 'inv += 1;', note: 'Each right-side element jumps over every remaining left element, not just one.' }, lines: J(`public class Main {
    static long inv = 0;

    static void merge(int[] a, int lo, int mid, int hi, int[] tmp) {
        int i = lo, j = mid + 1, k = lo;
        while (i <= mid && j <= hi) {
            if (a[i] <= a[j]) tmp[k++] = a[i++];
            else { inv += mid - i + 1; tmp[k++] = a[j++]; }
        }
        while (i <= mid) tmp[k++] = a[i++];
        while (j <= hi) tmp[k++] = a[j++];
        System.arraycopy(tmp, lo, a, lo, hi - lo + 1);
    }
}`) },
  'LC-110': { bug: { match: 'LEFT JOIN', replace: 'INNER JOIN', note: 'An inner join hides customers without orders, which the question asks to keep.' }, lines: J(`SELECT c.name, COUNT(o.id) AS orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name
ORDER BY orders DESC, c.name;`) },
  'LC-108': { bug: { match: '@Override', replace: '', note: 'Without overriding, the base-class method runs and polymorphism is lost.' }, lines: J(`public class Main {
    static class Shape { double area() { return 0; } }
    static class Circle extends Shape {
        double r;
        Circle(double r) { this.r = r; }
        @Override
        double area() { return Math.PI * r * r; }
    }
}`) },
  'LC-102': { bug: { match: 'sb.reverse().toString()', replace: 'sb.toString()', note: 'The builder is never reversed, so the original text is returned unchanged.' }, lines: J(`public class Main {
    static String reverseWords(String s) {
        String[] parts = s.trim().split("\\\\s+");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) sb.append(p).append(' ');
        return sb.reverse().toString().trim();
    }
}`) },
}

/** Source for a submission: the correct solution, or the same code with the typical mistake applied. */
export function sourceFor(code: string, buggy: boolean) {
  const s = MORE[code]
  if (!s) return liveCodeFor(code, buggy)
  const lines = [...s.lines], i = lines.findIndex((l) => l.includes(s.bug.match))
  if (!buggy || i < 0) return { text: lines.join('\n'), bugLine: -1, note: '' }
  lines[i] = lines[i].replace(s.bug.match, s.bug.replace)
  return { text: lines.join('\n'), bugLine: i, note: s.bug.note }
}
export const hasSource = (code: string) => !!MORE[code] || !!LIVE[code]
