import { Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { Search, Star } from 'lucide-react';
import ConfirmDialog from '../core/components/ConfirmDialog';
import { getToolRoute, registryErrors, tools } from '../tools/registry';
import type { ToolCategory } from '../tools/types';
import { clearHistory, readHistoryState, type HistoryEntry } from '../utils/history';
import { filterTools, getRecentTools } from '../utils/toolDiscovery';
import { readFavoriteIds, writeFavoriteIds } from '../utils/favorites';

export default function Home() {
  const availableTools = useMemo(() => tools.filter((tool) => tool.id !== 'template'), []);
  const categories = useMemo(
    () =>
      (['document', 'image', 'text', 'dev', 'other'] as const).filter((category) =>
        availableTools.some((tool) => tool.category === category),
      ),
    [availableTools],
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ToolCategory | 'all'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState(() => {
    const result = readFavoriteIds();
    return result;
  });
  const [storageMessage, setStorageMessage] = useState(favoriteIds.error);
  const [historyState, setHistoryState] = useState(() => readHistoryState());
  const [favoriteNotice, setFavoriteNotice] = useState('');
  const [favoriteUndoIds, setFavoriteUndoIds] = useState<string[] | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'ultimate-web-tools:history') {
        setHistoryState(readHistoryState());
      }
      if (event.key === null || event.key === 'ultimate-web-tools:favorites') {
        setFavoriteIds(readFavoriteIds());
        setFavoriteUndoIds(null);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);
  const recentTools = useMemo(
    () => getRecentTools(availableTools, historyState.entries),
    [availableTools, historyState.entries],
  );
  const visibleTools = useMemo(
    () =>
      filterTools(availableTools, {
        query,
        category,
        favoriteIds: favoritesOnly ? favoriteIds.ids : undefined,
      }),
    [availableTools, category, favoriteIds.ids, favoritesOnly, query],
  );
  const otherMatchingTools = useMemo(
    () =>
      visibleTools.length === 0 && query.trim() !== ''
        ? filterTools(availableTools, { query, category: 'all' })
        : [],
    [availableTools, query, visibleTools.length],
  );
  const hasActiveFilters = query.trim() !== '' || category !== 'all' || favoritesOnly;

  function toggleFavorite(toolId: string): void {
    const previousIds = favoriteIds.ids;
    const nextIds = favoriteIds.ids.includes(toolId)
      ? previousIds.filter((id) => id !== toolId)
      : [...previousIds, toolId];
    const saved = writeFavoriteIds(nextIds);
    setFavoriteIds({
      ids: nextIds,
      error: saved ? null : 'Favorites could not be saved on this device.',
    });
    setStorageMessage(saved ? null : 'Favorites could not be saved on this device.');
    setFavoriteNotice(
      saved
        ? `${nextIds.includes(toolId) ? 'Added to' : 'Removed from'} favorites.`
        : 'Favorite changed for this visit but could not be saved.',
    );
    setFavoriteUndoIds(previousIds);
  }

  function undoFavoriteChange(): void {
    if (!favoriteUndoIds) return;
    const saved = writeFavoriteIds(favoriteUndoIds);
    setFavoriteIds({
      ids: favoriteUndoIds,
      error: saved ? null : 'Favorites could not be saved on this device.',
    });
    setStorageMessage(saved ? null : 'Favorites could not be saved on this device.');
    setFavoriteNotice(
      saved
        ? 'Favorite change undone.'
        : 'Favorite change undone for this visit but could not be saved.',
    );
    setFavoriteUndoIds(null);
  }

  function handleClearHistory(): void {
    setConfirmClearHistory(false);
    if (!clearHistory()) {
      setHistoryState((current) => ({
        ...current,
        error: 'History could not be cleared. Check this browser’s storage settings and try again.',
      }));
      return;
    }
    setFavoriteUndoIds(null);
    setHistoryState({ entries: [], error: null });
    setFavoriteNotice('Local activity history cleared.');
  }

  function formatHistoryDate(entry: HistoryEntry): string {
    const date = new Date(entry.createdAt);
    return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
  }

  return (
    <main className="home-page" id="main-content">
      <section className="home-intro" aria-labelledby="home-heading">
        <h1 id="home-heading">What do you need to get done?</h1>
        <p className="lede">
          Private, practical tools for your files. Processing stays in your browser.
        </p>
        <label className="tool-search">
          <Search aria-hidden="true" size={20} />
          <span className="sr-only">Search tools</span>
          <input
            id="tool-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by tool, file type, or task"
            aria-label="Search tools"
          />
          <kbd aria-hidden="true">/</kbd>
        </label>
      </section>

      {storageMessage && (
        <p className="home-status home-status-error" role="status">
          {storageMessage}
        </p>
      )}
      {favoriteNotice && (
        <div className="home-status">
          <span role="status" aria-live="polite">
            {favoriteNotice}
          </span>
          {favoriteUndoIds && (
            <button className="text-link inline-action" type="button" onClick={undoFavoriteChange}>
              Undo
            </button>
          )}
        </div>
      )}

      {registryErrors.length > 0 && (
        <section
          className="status-panel status-panel-error"
          role="alert"
          aria-labelledby="registry-errors-heading"
        >
          <h2 id="registry-errors-heading">Some tools are unavailable</h2>
          <p>These tool registrations need attention:</p>
          <ul>
            {registryErrors.map((error) => (
              <li key={error.source}>
                <code>{error.source}</code>: {error.issues.join(' ')}
              </li>
            ))}
          </ul>
        </section>
      )}

      {recentTools.length > 0 && (
        <section className="recent-tools" aria-labelledby="recent-tools-heading">
          <h2 id="recent-tools-heading">Recently used</h2>
          <nav className="recent-tools-list" aria-label="Recently used tools">
            {recentTools.map((tool) => (
              <Link className="recent-tool-link" to={getToolRoute(tool.id)} key={tool.id}>
                {tool.name}
              </Link>
            ))}
          </nav>
        </section>
      )}

      <section className="activity-history" aria-labelledby="activity-history-heading">
        <div className="history-heading">
          <div>
            <h2 id="activity-history-heading">Local activity</h2>
            <p>Only tool names and activity times are saved on this device.</p>
          </div>
          <button
            className="history-clear"
            type="button"
            onClick={() => setConfirmClearHistory(true)}
            disabled={historyState.entries.length === 0 && historyState.error === null}
          >
            Clear history
          </button>
        </div>
        {historyState.error ? (
          <p className="home-status home-status-error" role="status">
            {historyState.error}
          </p>
        ) : historyState.entries.length > 0 ? (
          <ul className="history-list">
            {historyState.entries.slice(0, 5).map((entry) => {
              const tool = availableTools.find((candidate) => candidate.id === entry.toolId);
              return (
                <li className="history-entry" key={entry.id}>
                  <span>
                    {tool ? <Link to={getToolRoute(tool.id)}>{tool.name}</Link> : entry.label}
                  </span>
                  <time dateTime={entry.createdAt}>{formatHistoryDate(entry)}</time>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="history-empty">Your recent tool activity will appear here.</p>
        )}
      </section>
      <ConfirmDialog
        open={confirmClearHistory}
        title="Clear local activity?"
        description="This removes the recent tool activity saved on this device. It cannot be undone."
        confirmLabel="Clear history"
        onCancel={() => setConfirmClearHistory(false)}
        onConfirm={handleClearHistory}
      />

      <section className="tool-discovery" aria-labelledby="available-tools-heading">
        <div className="discovery-heading">
          <div>
            <h2 id="available-tools-heading">Explore tools</h2>
            <p>
              {visibleTools.length} {visibleTools.length === 1 ? 'tool' : 'tools'} available
            </p>
          </div>
          <button
            className={`favorite-filter${favoritesOnly ? ' is-selected' : ''}`}
            type="button"
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((selected) => !selected)}
          >
            <Star aria-hidden="true" size={17} />
            Favorites
          </button>
          {hasActiveFilters && (
            <button
              className="clear-filters"
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
                setFavoritesOnly(false);
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        <nav className="category-filters" aria-label="Filter tools by category">
          <button
            className={`category-filter${category === 'all' ? ' is-selected' : ''}`}
            type="button"
            aria-pressed={category === 'all'}
            onClick={() => setCategory('all')}
          >
            All tools
          </button>
          {categories.map((item) => (
            <button
              className={`category-filter${category === item ? ' is-selected' : ''}`}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
              key={item}
            >
              {
                {
                  dev: 'Developer',
                  document: 'Documents',
                  image: 'Images',
                  other: 'Other',
                  text: 'Text',
                }[item]
              }
            </button>
          ))}
        </nav>

        {visibleTools.length > 0 ? (
          <div className="tool-grid">
            {visibleTools.map((tool) => {
              const Icon = tool.icon;
              const isFavorite = favoriteIds.ids.includes(tool.id);
              return (
                <article className="tool-card" key={tool.id}>
                  <Link className="tool-card-link" to={getToolRoute(tool.id)}>
                    <span className="tool-card-icon">
                      <Icon aria-hidden="true" size={21} />
                    </span>
                    <strong>{tool.name}</strong>
                    <span className="tool-card-description">{tool.description}</span>
                  </Link>
                  <button
                    className={`favorite-toggle${isFavorite ? ' is-favorite' : ''}`}
                    type="button"
                    aria-label={`${isFavorite ? 'Remove' : 'Add'} ${tool.name} ${isFavorite ? 'from' : 'to'} favorites`}
                    aria-pressed={isFavorite}
                    onClick={() => toggleFavorite(tool.id)}
                  >
                    <Star aria-hidden="true" size={18} />
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="tool-empty-state" role="status">
            <h3>
              {favoritesOnly && favoriteIds.ids.length === 0
                ? 'No favorites yet'
                : 'No tools found'}
            </h3>
            <p>
              {favoritesOnly && favoriteIds.ids.length === 0
                ? 'Save a tool with the star button and it will appear here.'
                : 'Try another search or clear a filter to see more tools.'}
            </p>
            {otherMatchingTools.length > 0 && (
              <div className="matching-alternatives">
                <h4>Other tools that match</h4>
                <ul>
                  {otherMatchingTools.map((tool) => (
                    <li key={tool.id}>
                      <Link to={getToolRoute(tool.id)}>{tool.name}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <button
              className="text-link"
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
                setFavoritesOnly(false);
              }}
            >
              Show all tools
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
