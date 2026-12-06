import { cn } from './ui'

const KW = new Set(['import', 'public', 'class', 'static', 'void', 'int', 'long', 'char', 'boolean', 'return', 'if', 'else', 'while', 'for', 'new', 'continue', 'true', 'false', 'null'])
function tok(l: string) {
  const cm = l.indexOf('//')
  const body = cm >= 0 ? l.slice(0, cm) : l
  const parts = body.split(/("[^"]*"|'[^']*'|\b\d+\b|\b[A-Za-z_]\w*\b)/g)
  return <>{parts.map((p, i) => /^["']/.test(p) ? <span key={i} className="text-ok">{p}</span> : /^\d+$/.test(p) ? <span key={i} className="text-warn">{p}</span> : KW.has(p) ? <span key={i} className="text-ai">{p}</span> : /^[A-Z]\w+$/.test(p) ? <span key={i} className="text-brandink">{p}</span> : p)}{cm >= 0 && <span className="italic text-faint">{l.slice(cm)}</span>}</>
}
/** Read-only, syntax-tinted code with line numbers. `flag` marks one line (0-based) as the likely issue. */
export function CodeBlock({ code, flag = -1, className }: { code: string; flag?: number; className?: string }) {
  return (
    <pre className={cn('overflow-auto rounded-lg border border-line bg-sunken/60 py-2 font-mono text-[12px] leading-[1.65] text-ink2', className)}>
      <code>{code.split('\n').map((l, i) => (
        <div key={i} className={cn('flex gap-3 px-3', i === flag && 'bg-errsoft')}>
          <span className="num w-5 shrink-0 select-none text-right text-faint">{i + 1}</span>
          <span className="whitespace-pre">{tok(l) || ' '}</span>
          {i === flag && <span className="ml-auto shrink-0 select-none pl-3 font-sans text-[10.5px] font-semibold uppercase text-err">likely issue</span>}
        </div>))}</code>
    </pre>
  )
}
