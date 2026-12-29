import { Button } from '@/components/Button';
import { Pagination } from '@/components/spurs-women/admin/Pagination';
import SearchInput from '@/components/spurs-women/SearchInput';
import { useSearchPagination } from '@/hooks/useSearchPagination';

// Stable fallback for callers that don't pass `search` (most RelatedList usages).
// Module-level, not inline, so it's the same function reference across renders -
// an inline `() => true` would be a fresh reference every render, defeating
// useSearchPagination's own useMemo for every one of those non-search usages.
const alwaysMatch = () => true;

interface ColumnConfig<T> {
  key: keyof T;
  label: string;
  render?: (value: unknown, record: T) => React.ReactNode;
  /** Overrides the React key when two columns share the same `key` (e.g. both deriving from the same field). */
  id?: string;
}

interface RelatedListSearchConfig<T> {
  /** Used to build the SearchInput's id/label. */
  id: string;
  placeholder: string;
  filterFn: (record: T, search: string) => unknown;
  perPage?: number;
}

interface RelatedListProps<T> {
  title: string;
  records: T[];
  columns: ColumnConfig<T>[];
  onNew?: () => void;
  onRecordClick?: (record: T) => void;
  emptyMessage?: string;
  // Opt-in: most related lists (Player History, Media, Stadium Name, a single
  // match's Player Stats squad) stay naturally small and don't need this - only
  // pass it for a list that can grow long (e.g. a player's career Player Stats,
  // see WEB-169), so the rest keep their current simple, unpaginated rendering.
  search?: RelatedListSearchConfig<T>;
  /** True while `records` is still being fetched: shows a loading row, not the empty message (WEB-373). */
  loading?: boolean;
  /** Set when fetching `records` failed: shows this in place of the list and its empty message (WEB-259). */
  error?: string | null;
}

export function RelatedList<T extends Record<string, unknown> | { id?: string }>({
  title,
  records,
  columns,
  onNew,
  onRecordClick,
  emptyMessage = 'No records found',
  search,
  loading = false,
  error = null,
}: RelatedListProps<T>) {
  // Hooks can't be called conditionally, so this always runs - harmless when `search`
  // is omitted, since `filterFn`/`perPage` then just fall back to identity/unpaginated.
  const {
    search: searchValue,
    setSearch,
    currentPage,
    setCurrentPage,
    totalPages,
    filteredCount,
    paginatedItems,
  } = useSearchPagination(records, search?.filterFn ?? alwaysMatch, search?.perPage);
  // Only once the records actually arrived: the count, search and pagination
  // would otherwise describe an empty list that isn't really empty.
  const loaded = !loading && !error;

  return (
    <div className="mb-6 border border-[var(--spurs-line)] rounded-[var(--card-radius)] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-[var(--spurs-bg)]">
        <h3 className="font-semibold text-[var(--spurs-text)]">
          {title}
          {loaded && ` (${search ? filteredCount : records.length})`}
        </h3>
        {onNew && (
          <Button variant="secondary" size="sm" onClick={onNew}>
            New
          </Button>
        )}
      </div>
      {search && loaded && records.length > 0 && (
        <div className="px-4 py-3 border-t border-[var(--spurs-line)]">
          <SearchInput
            id={`${search.id}-search`}
            label={`Search ${title}`}
            srOnlyLabel
            placeholder={search.placeholder}
            value={searchValue}
            onChange={setSearch}
          />
        </div>
      )}
      {loading ? (
        <div role="status" className="p-4 text-center text-[var(--spurs-text-soft)]">
          Loading {title.toLowerCase()}...
        </div>
      ) : error ? (
        <div role="alert" className="p-4 text-center text-[var(--spurs-alert)]">
          {error}
        </div>
      ) : records.length === 0 ? (
        <div className="p-4 text-center text-[var(--spurs-text-soft)]">{emptyMessage}</div>
      ) : paginatedItems.length === 0 ? (
        <div className="p-4 text-center text-[var(--spurs-text-soft)]">No {title.toLowerCase()} match your search</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--spurs-line)] ">
                {columns.map((column) => (
                  <th key={column.id ?? String(column.key)} className="text-left p-2 text-[var(--spurs-text-soft)]">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map((record, index) => (
                <tr
                  key={(record.id as string) || index}
                  className={`border-b border-[var(--spurs-line)] ${
                    onRecordClick ? 'admin-row-focusable cursor-pointer hover:bg-[var(--spurs-opacity-15)]' : ''
                  } transition-colors`}
                  onClick={() => onRecordClick?.(record)}
                  tabIndex={onRecordClick ? 0 : undefined}
                  onKeyDown={
                    onRecordClick
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRecordClick(record);
                          }
                        }
                      : undefined
                  }
                >
                  {columns.map((column) => (
                    <td key={column.id ?? String(column.key)} className="p-2 text-[var(--spurs-text-soft)]">
                      {column.render
                        ? column.render(record[column.key], record)
                        : ((record[column.key] as string | number | null) ?? '-')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {search && loaded && (
        <div className="px-4 pb-3">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredCount}
            perPage={search.perPage ?? filteredCount}
            itemLabel={title.toLowerCase()}
            onPageChange={setCurrentPage}
          />
        </div>
      )}
    </div>
  );
}
