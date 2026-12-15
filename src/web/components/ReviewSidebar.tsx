import { useMemo, useState } from 'react';
import { Eye, EyeOff, Search, ShieldCheck } from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '../../core/index.js';
import { FRIENDLY_CATEGORY_META, getPillToneClass } from '../utils/labels.js';
import type { ReviewItem } from '../utils/review.js';

const PAGE_LIMIT = 250;

interface ReviewSidebarProps {
  items: readonly ReviewItem[];
  scanKey: string;
  uncheckedKeys: ReadonlySet<string>;
  activeItemKey: string | null;
  placeholderByKey: ReadonlyMap<string, string>;
  onToggleItem: (key: string) => void;
  onSelectAll: () => void;
  onUncheckAll: () => void;
  onFocusItem: (item: ReviewItem) => void;
}

export function ReviewSidebar({
  items,
  scanKey,
  uncheckedKeys,
  activeItemKey,
  placeholderByKey,
  onToggleItem,
  onSelectAll,
  onUncheckAll,
  onFocusItem,
}: ReviewSidebarProps) {
  const [revealValues, setRevealValues] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_LIMIT);

  const filteredItems = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const label = FRIENDLY_CATEGORY_META[item.category].label.toLowerCase();
      return (
        label.includes(q) ||
        item.baselinePlaceholder.toLowerCase().includes(q) ||
        (revealValues && item.rawValue.toLowerCase().includes(q))
      );
    });
  }, [items, filterQuery, revealValues]);

  const hiddenCount = items.filter((item) => !uncheckedKeys.has(item.key)).length;
  const shownItems = filteredItems.slice(0, visibleLimit);
  const hasMore = filteredItems.length > visibleLimit;

  return (
    <aside className="studio-pane review-pane" aria-label="Review detected items">
      <div className="pane-bar">
        <div className="pane-bar-left">
          <span className="pane-eyebrow">REVIEW</span>
          <span className="pane-telemetry">
            {hiddenCount} OF {items.length}
          </span>
        </div>

        <button
          type="button"
          className={`btn-peek ${revealValues ? 'is-active' : ''}`}
          onClick={() => setRevealValues((v) => !v)}
          disabled={items.length === 0}
          title={
            revealValues
              ? 'Mask values in this sidebar'
              : 'Reveal matched text locally to check for false positives'
          }
        >
          {revealValues ? <EyeOff size={12} /> : <Eye size={12} />}
          <span>{revealValues ? 'Mask' : 'Peek'}</span>
        </button>
      </div>

      {items.length > 0 && (
        <div className="review-controls">
          <div className="review-search">
            <Search size={12} className="search-icon" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => {
                setFilterQuery(e.target.value);
                setVisibleLimit(PAGE_LIMIT);
              }}
              placeholder="Filter items..."
              aria-label="Filter detected items"
            />
          </div>

          <div className="review-bulk">
            <button
              type="button"
              className="link-action"
              onClick={onSelectAll}
              disabled={hiddenCount === items.length}
            >
              Hide all
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="link-action"
              onClick={onUncheckAll}
              disabled={hiddenCount === 0}
            >
              Keep all
            </button>
          </div>
        </div>
      )}

      <div key={scanKey} className="review-list">
        {items.length === 0 ? (
          <div className="review-empty">
            <ShieldCheck size={20} className="empty-icon" />
            <strong>All clear</strong>
            <p>
              Flagged keys, links, and tokens will show up here so you can uncheck any
              false positives.
            </p>
          </div>
        ) : shownItems.length === 0 ? (
          <div className="review-empty">
            <p>No items match “{filterQuery}”.</p>
          </div>
        ) : (
          <>
            {shownItems.map((item, idx) => {
              const isChecked = !uncheckedKeys.has(item.key);
              const friendly = FRIENDLY_CATEGORY_META[item.category];
              const toneClass = getPillToneClass(
                CATEGORY_DEFINITIONS[item.category].tone,
              );
              const activePlaceholder = placeholderByKey.get(item.key);
              const isFocused = item.key === activeItemKey;

              return (
                <div
                  key={item.key}
                  className={`review-row row-stagger ${isChecked ? '' : 'is-unchecked'} ${isFocused ? 'is-focused' : ''}`}
                  style={{ animationDelay: `${Math.min(idx * 22, 220)}ms` }}
                >
                  <label className="clean-check row-checkbox">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleItem(item.key)}
                      aria-label={`${isChecked ? 'Keep' : 'Hide'} ${friendly.label} ${item.maskedPreview}`}
                    />
                    <span className="check-box" aria-hidden="true" />
                  </label>

                  <button
                    type="button"
                    className="review-body-btn"
                    onClick={() => onFocusItem(item)}
                    title={
                      isChecked
                        ? 'Click to locate in Cleaned output'
                        : 'Unchecked — kept as original in output'
                    }
                  >
                    <div className="review-row-top">
                      <span className="review-label">{friendly.label}</span>
                      {isChecked && activePlaceholder ? (
                        <code className={`review-token ${toneClass}`}>
                          {activePlaceholder}
                        </code>
                      ) : (
                        <span className="kept-badge">Kept</span>
                      )}
                    </div>

                    <div className="review-row-bottom">
                      <code className="review-preview">
                        {revealValues ? item.rawValue : item.maskedPreview}
                      </code>
                      <span className="review-lines">
                        {item.occurrences > 1 ? `×${item.occurrences} · ` : ''}L
                        {item.lines.slice(0, 3).join(', ')}
                        {item.lines.length > 3 ? '…' : ''}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}

            {hasMore && (
              <button
                type="button"
                className="btn-load-more"
                onClick={() => setVisibleLimit((n) => n + PAGE_LIMIT)}
              >
                Show {Math.min(PAGE_LIMIT, filteredItems.length - visibleLimit)} more (
                {filteredItems.length - visibleLimit} left)
              </button>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
