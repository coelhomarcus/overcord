
import { EmptyState } from '@/shared/ui/empty-state';
import { Button } from '@/shared/ui/primitives/button';

/** A search in any friends view that found nothing. Pendentes stacks three of
 * these (one per section), so there it is compact and leaves clearing to the
 * one search box above them. */
export function SearchEmpty({ query, onClear, compact = false }: { query: string; onClear?: () => void; compact?: boolean }) {
  return (
    <EmptyState
      illustration="search"
      size={compact ? 'compact' : 'default'}
      title="Nenhum resultado"
      description={`Nada corresponde a “${query}”. Confira a grafia ou tente outro nome.`}
      action={onClear && <Button type="button" variant="secondary" size="sm" onClick={onClear}>Limpar busca</Button>}
    />
  );
}
