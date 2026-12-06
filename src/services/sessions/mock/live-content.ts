// Content used to make simulated submissions feel real. All of it is illustrative prototype data.
export type Snippet = { lines: string[]; bug: { match: string; replace: string; note: string } }
const J = (s: string) => s.split('\n')
export const SNIPPETS: Record<string, Snippet> = {
  'LC-117': { bug: { match: 'adj.get(v).add(u);', replace: '', note: 'Each edge is stored in one direction only, so some nodes are never reached.' }, lines: J(`import java.util.*;

public class Main {
    static List<List<Integer>> adj = new ArrayList<>();
    static boolean[] seen;

    static void dfs(int u) {
        seen[u] = true;
        for (int v : adj.get(u)) if (!seen[v]) dfs(v);
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), m = in.nextInt();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < m; i++) { int u = in.nextInt(), v = in.nextInt(); adj.get(u).add(v); adj.get(v).add(u); }
        seen = new boolean[n];
        int components = 0;
        for (int i = 0; i < n; i++) if (!seen[i]) { dfs(i); components++; }
        System.out.println(components);
    }
}`) },
  'LC-121': { bug: { match: ' || dist[x][y] != -1', replace: '', note: 'Visited cells are queued again, so BFS revisits cells and runs past the time limit.' }, lines: J(`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int r = in.nextInt(), c = in.nextInt();
        char[][] g = new char[r][];
        for (int i = 0; i < r; i++) g[i] = in.next().toCharArray();
        int[][] dist = new int[r][c];
        for (int[] row : dist) Arrays.fill(row, -1);
        Deque<int[]> q = new ArrayDeque<>();
        q.add(new int[]{0, 0}); dist[0][0] = 0;
        int[] dx = {1, -1, 0, 0}, dy = {0, 0, 1, -1};
        while (!q.isEmpty()) {
            int[] cur = q.poll();
            for (int k = 0; k < 4; k++) {
                int x = cur[0] + dx[k], y = cur[1] + dy[k];
                if (x < 0 || y < 0 || x >= r || y >= c || g[x][y] == '#' || dist[x][y] != -1) continue;
                dist[x][y] = dist[cur[0]][cur[1]] + 1;
                q.add(new int[]{x, y});
            }
        }
        System.out.println(dist[r - 1][c - 1]);
    }
}`) },
  'LC-106': { bug: { match: 'Collections.sort(a);', replace: '/* order as read */', note: 'Neighbours are not sorted, so the visiting order differs from the expected output.' }, lines: J(`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), m = in.nextInt();
        List<List<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < m; i++) { int u = in.nextInt(), v = in.nextInt(); adj.get(u).add(v); adj.get(v).add(u); }
        for (List<Integer> a : adj) Collections.sort(a);
        boolean[] seen = new boolean[n];
        Deque<Integer> q = new ArrayDeque<>();
        StringBuilder out = new StringBuilder();
        q.add(0); seen[0] = true;
        while (!q.isEmpty()) {
            int u = q.poll();
            out.append(u).append(' ');
            for (int v : adj.get(u)) if (!seen[v]) { seen[v] = true; q.add(v); }
        }
        System.out.println(out.toString().trim());
    }
}`) },
  'LC-112': { bug: { match: 'state[v] == 1) return true', replace: 'state[v] == 2) return true', note: 'Checks finished nodes instead of nodes on the current recursion stack.' }, lines: J(`import java.util.*;

public class Main {
    static List<List<Integer>> adj = new ArrayList<>();
    static int[] state; // 0 = new, 1 = on stack, 2 = done

    static boolean dfs(int u) {
        state[u] = 1;
        for (int v : adj.get(u)) {
            if (state[v] == 1) return true;
            if (state[v] == 0 && dfs(v)) return true;
        }
        state[u] = 2;
        return false;
    }

    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), m = in.nextInt();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < m; i++) adj.get(in.nextInt()).add(in.nextInt());
        state = new int[n];
        for (int i = 0; i < n; i++) if (state[i] == 0 && dfs(i)) { System.out.println("YES"); return; }
        System.out.println("NO");
    }
}`) },
  'LC-115': { bug: { match: 'if (cur[0] > d[u]) continue;', replace: '', note: 'Stale priority-queue entries are processed again, which is slow on large graphs.' }, lines: J(`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), m = in.nextInt();
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new ArrayList<>());
        for (int i = 0; i < m; i++) { int u = in.nextInt(), v = in.nextInt(), w = in.nextInt(); adj.get(u).add(new int[]{v, w}); adj.get(v).add(new int[]{u, w}); }
        long[] d = new long[n];
        Arrays.fill(d, Long.MAX_VALUE);
        PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0]));
        d[0] = 0; pq.add(new long[]{0, 0});
        while (!pq.isEmpty()) {
            long[] cur = pq.poll();
            int u = (int) cur[1];
            if (cur[0] > d[u]) continue;
            for (int[] e : adj.get(u)) if (d[u] + e[1] < d[e[0]]) { d[e[0]] = d[u] + e[1]; pq.add(new long[]{d[e[0]], e[0]}); }
        }
        StringBuilder out = new StringBuilder();
        for (long x : d) out.append(x == Long.MAX_VALUE ? "INF" : x).append(' ');
        System.out.println(out.toString().trim());
    }
}`) },
}
export const snippetFor = (code: string) => SNIPPETS[code] ?? SNIPPETS['LC-106']

/** Source for an attempt: the correct solution, or the same code with the typical bug applied. */
export function codeFor(code: string, buggy: boolean) {
  const s = snippetFor(code)
  const lines = [...s.lines]
  const i = lines.findIndex((l) => l.includes(s.bug.match))
  if (!buggy || i < 0) return { text: lines.join('\n'), bugLine: -1, note: '' }
  lines[i] = lines[i].replace(s.bug.match, s.bug.replace)
  return { text: lines.join('\n'), bugLine: i, note: s.bug.note }
}

export const TEST_LABELS: Record<string, string[]> = {
  'LC-117': ['two components', 'single node, no edges', 'fully connected', 'isolated nodes only', 'duplicate edges', 'self-loop ignored', 'chain of 10⁴ nodes', 'star graph', 'two cliques', 'sparse, n = 10⁴'],
  'LC-121': ['open 3×3 grid', 'start is walled in', 'single column', 'single row', 'spiral corridor', 'no path exists', 'maze with dead ends', 'open 1000×1000', 'diagonal wall', 'one-cell grid'],
  'LC-106': ['sample graph', 'disconnected nodes', 'neighbour order matters', 'single node', 'path graph', 'complete graph K₆', 'star from node 0', 'cycle of 8', 'n = 10⁴, m = 5·10⁴', 'repeated edges'],
  'LC-112': ['simple 3-cycle', 'DAG with diamond', 'self-loop', 'cycle behind long path', 'two components, one cyclic', 'back edge to root', 'disconnected DAG', 'cross edge (no cycle)', 'deep chain 10⁴', 'dense DAG'],
  'LC-115': ['sample weighted graph', 'unreachable node', 'parallel edges', 'zero-distance start', 'long chain of weights', 'heavy edges overflow int', 'star graph', 'grid-like graph', 'n = 10⁴ sparse', 'dense graph'],
}
export const testLabel = (code: string, i: number) => (TEST_LABELS[code]?.[i] ?? `stress test ${i + 1}`)

export const ERROR_TEXT = {
  compile: ["Main.java:17: error: ';' expected", "Main.java:9: error: cannot find symbol\n  symbol:   variable adjList", "Main.java:22: error: incompatible types: possible lossy conversion from long to int"],
  runtime: ['Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 5\n    at Main.main(Main.java:19)', 'Exception in thread "main" java.lang.StackOverflowError\n    at Main.dfs(Main.java:8)', 'Exception in thread "main" java.util.NoSuchElementException\n    at Main.main(Main.java:14)'],
}
export const AI_PROMPTS = {
  hint: ['How do I avoid visiting the same node twice?', 'What data structure gives level-by-level order?', 'Why would a visited array help here?', 'How is a connected component defined?', 'Should I use a stack or a queue for BFS?'],
  debug: ['My output is correct on the sample but fails hidden tests. Where should I look?', 'Why does my solution exceed the time limit?', 'Can you help me understand this StackOverflowError?', 'Which test case could break my cycle check?'],
}
