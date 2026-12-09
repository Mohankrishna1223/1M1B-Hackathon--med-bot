import { useState } from 'react';
import {
  ChatOutlineIcon,
  ChevronRightIcon,
  MedBubbleIcon,
  PlusCircleIcon,
  SearchIcon,
  SettingsIcon,
  SidebarWaveBg,
} from './Icons';

export default function Sidebar({
  copy,
  conversations,
  activeConvId,
  activeView,
  isOpen,
  isHistoryLoading = false,
  onCloseMobile,
  onSelectMed,
  onNewConversation,
  onSelectConversation,
  onRenameConversation,
  onTogglePinConversation,
  onDeleteConversation,
  onOpenAccount,
  onOpenSettings,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredConversations = normalizedQuery
    ? conversations.filter((conv) => {
        const titleMatch = conv.title.toLowerCase().includes(normalizedQuery);
        const msgMatch = conv.messages.some((m) =>
          (m.text || '').toLowerCase().includes(normalizedQuery)
        );
        return titleMatch || msgMatch;
      })
    : conversations;

  const sortedConversations = [...filteredConversations].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return 0;
  });

  return (
    <>
      <div
        className={`med-sidebar-backdrop ${isOpen ? 'is-open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        className={`med-sidebar ${isOpen ? 'is-open' : ''}`}
        aria-label="Med navigation sidebar"
      >
        <div className="med-sidebar-brand">
          <img
            src="/logo.png"
            alt="Synergy Cloud AI Solutions"
            className="med-sidebar-logo"
          />
        </div>

        <nav className="med-sidebar-nav" aria-label="Primary">
          <button
            type="button"
            className={`med-nav-item ${activeView === 'med' ? 'is-active' : ''}`}
            onClick={() => {
              onSelectMed();
              onCloseMobile();
            }}
          >
            <MedBubbleIcon size={18} />
            <span>{copy.navMed}</span>
          </button>

          <button
            type="button"
            className="med-nav-item is-primary"
            onClick={() => {
              onNewConversation();
              onCloseMobile();
            }}
          >
            <PlusCircleIcon size={18} />
            <span>{copy.newConversation}</span>
          </button>

          <button
            type="button"
            className="med-nav-item"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((prev) => !prev)}
          >
            <SearchIcon size={17} />
            <span>{copy.searchHistory}</span>
          </button>

          {searchOpen && (
            <div className="med-search-wrap">
              <input
                type="search"
                className="med-search-input"
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchHistory}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
            </div>
          )}
        </nav>

        <div className="med-recent-section">
          <p className="med-recent-heading">{copy.recentLabel}</p>
          {isHistoryLoading ? (
            <div style={{ padding: '8px 10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <img src="/logo.png" alt="Loading" style={{ width: 20, height: 20, objectFit: 'contain' }} />
                <div style={{ flex: 1, height: 4, background: '#e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ width: '60%', height: '100%', background: '#0ea5e9', animation: 'pulse 1.2s infinite' }} />
                </div>
              </div>
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  style={{
                    height: 32,
                    borderRadius: 8,
                    background: 'rgba(148, 163, 184, 0.18)',
                    marginBottom: 8,
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="med-recent-list" role="list">
              {sortedConversations.length === 0 ? (
                <p className="med-recent-empty">{copy.noMatchingHistory}</p>
              ) : (
                sortedConversations.map((conv) => (
                  <div
                    key={conv.id}
                    role="listitem"
                    className={`med-recent-item-wrap ${activeConvId === conv.id ? 'is-active' : ''}`}
                    style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
                  >
                    <button
                      type="button"
                      className={`med-recent-item ${activeConvId === conv.id ? 'is-active' : ''}`}
                      style={{ flex: 1, paddingRight: 28 }}
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onCloseMobile();
                      }}
                    >
                      <ChatOutlineIcon size={16} />
                      <span className="med-recent-title">
                        {conv.pinned ? '📌 ' : ''}
                        {conv.title}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label="Chat options"
                      className="med-recent-dots-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(openMenuId === conv.id ? null : conv.id);
                      }}
                      style={{
                        position: 'absolute',
                        right: 6,
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '4px 6px',
                        fontSize: 16,
                        color: 'inherit',
                        opacity: 0.75,
                      }}
                    >
                      ⋮
                    </button>

                    {openMenuId === conv.id && (
                      <div
                        style={{
                          position: 'absolute',
                          right: 6,
                          top: '100%',
                          zIndex: 30,
                          background: '#1e293b',
                          color: '#f8fafc',
                          border: '1px solid #334155',
                          borderRadius: 8,
                          padding: 4,
                          minWidth: 130,
                          boxShadow: '0 8px 20px rgba(0,0,0,0.25)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            const nextTitle = window.prompt('Rename chat:', conv.title);
                            if (nextTitle && nextTitle.trim()) {
                              onRenameConversation?.(conv.id, nextTitle.trim());
                            }
                          }}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 10px', background: 'transparent', border: 'none', color: '#f8fafc', cursor: 'pointer', fontSize: 13 }}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onTogglePinConversation?.(conv.id);
                          }}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 10px', background: 'transparent', border: 'none', color: '#f8fafc', cursor: 'pointer', fontSize: 13 }}
                        >
                          {conv.pinned ? 'Unpin' : 'Pin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            if (window.confirm(`Delete "${conv.title}"? This cannot be undone.`)) {
                              onDeleteConversation?.(conv.id);
                            }
                          }}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 10px', background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 13 }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="med-sidebar-footer">
          <button
            type="button"
            className="med-footer-btn"
            onClick={() => {
              onOpenAccount();
              onCloseMobile();
            }}
          >
            <span className="med-account-avatar" aria-hidden="true">
              A
            </span>
            <span className="med-footer-text">
              <span className="med-footer-title">{copy.myAccount}</span>
              <span className="med-footer-sub">{copy.personalSettings}</span>
            </span>
            <ChevronRightIcon size={15} />
          </button>

          <button
            type="button"
            className="med-footer-btn"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
          >
            <span style={{ color: '#727272', display: 'inline-flex', padding: '0 4px' }}>
              <SettingsIcon size={18} />
            </span>
            <span className="med-footer-text">
              <span className="med-footer-title">{copy.settings}</span>
            </span>
            <ChevronRightIcon size={15} />
          </button>
        </div>

        <SidebarWaveBg />
      </aside>
    </>
  );
}
