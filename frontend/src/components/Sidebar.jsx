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
  onCloseMobile,
  onSelectMed,
  onNewConversation,
  onSelectConversation,
  onOpenAccount,
  onOpenSettings,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
          <div className="med-recent-list" role="list">
            {filteredConversations.length === 0 ? (
              <p className="med-recent-empty">{copy.noMatchingHistory}</p>
            ) : (
              filteredConversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  role="listitem"
                  className={`med-recent-item ${
                    activeConvId === conv.id ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    onSelectConversation(conv.id);
                    onCloseMobile();
                  }}
                >
                  <ChatOutlineIcon size={16} />
                  <span className="med-recent-title">{conv.title}</span>
                </button>
              ))
            )}
          </div>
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
