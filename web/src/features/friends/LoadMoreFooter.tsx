import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/primitives/button';

interface ListLike { hasMore: boolean; loadingMore: boolean; loadMoreError: boolean; loadMore: () => void; stale: boolean; retry: () => void }

/** What sits under a paginated list: the next page, a failed next page (the rows
 * above stay), and a list that couldn't be refreshed. */
export function LoadMoreFooter({ list, className }: { list: ListLike; className?: string }) {
  const { t: translateUi } = useTranslation('friends');
  if (!list.hasMore && !list.loadMoreError && !list.stale) return null;
  return (
    <div className={`flex flex-col items-center gap-2 ${className ?? ''}`}>
      {list.stale && (
        <p role="status" className="flex items-center gap-2 text-caption text-text-muted">
          <span>{translateUi('unableToUpdateList')}</span>
          <button type="button" onClick={list.retry} className="relative touch-target rounded-sm font-medium underline-offset-2 focus-ring hover:underline">{translateUi('tryAgain')}</button>
        </p>
      )}
      {list.loadMoreError && <p role="alert" className="text-caption text-red-text">{translateUi('couldNotLoadAnymore')}</p>}
      {(list.hasMore || list.loadMoreError) && (
        <Button type="button" variant="ghost" size="sm" disabled={list.loadingMore} onClick={list.loadMore}>
          {list.loadingMore ? translateUi('loading') : list.loadMoreError ? translateUi('tryAgain') : translateUi('loadMore')}
        </Button>
      )}
    </div>
  );
}
