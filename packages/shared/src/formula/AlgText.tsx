export function AlgText({ alg, className = '' }: { alg: string; className?: string }) {
  const tokens = alg.trim().split(/\s+/).filter(Boolean)
  return (
    <code className={`font-mono ${className}`}>
      {tokens.map((token, index) => (
        <span key={index} className={token.includes("'") ? 'text-[var(--app-danger)]' : ''}>
          {token}{index < tokens.length - 1 ? ' ' : ''}
        </span>
      ))}
    </code>
  )
}
