import { useEffect, useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import { BellIcon, ChevronDownIcon, GlobeIcon, MenuIcon, UserIcon } from './Icons';
import NotificationPanel from './NotificationPanel';
import ProfileMenu from './ProfileMenu';

export default function Header({
  copy,
  language,
  onChangeLanguage,
  notifications,
  onMarkAllRead,
  onClearNotifications,
  onToggleSidebar,
  onOpenAccount,
  onOpenSettings,
  onOpenToolsModal,
  backendStatus,
}) {
  const [openMenu, setOpenMenu] = useState(null); // 'lang' | 'notif' | 'profile' | null
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setOpenMenu(null);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const currentLangObj =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="med-header">
      <div className="med-header-left">
        <button
          type="button"
          className="med-menu-btn"
          aria-label="Open navigation menu"
          onClick={onToggleSidebar}
        >
          <MenuIcon size={18} />
        </button>
        <h1 className="med-header-title">{copy.brandHeader}</h1>
      </div>

      <div className="med-header-actions" ref={containerRef}>
        <button
          type="button"
          className="med-lang-btn"
          aria-label="Select interface language"
          aria-expanded={openMenu === 'lang'}
          onClick={() => setOpenMenu((prev) => (prev === 'lang' ? null : 'lang'))}
        >
          <GlobeIcon size={17} />
          <span>{currentLangObj.label}</span>
          <ChevronDownIcon size={14} />
        </button>

        {openMenu === 'lang' && (
          <div className="med-popover" role="menu" aria-label="Language options">
            <div className="med-popover-header">
              <p className="med-popover-title">Language</p>
            </div>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                role="menuitemradio"
                aria-checked={language === lang.code}
                className={`med-popover-item ${language === lang.code ? 'is-selected' : ''}`}
                onClick={() => {
                  onChangeLanguage(lang.code);
                  setOpenMenu(null);
                }}
              >
                <span>{lang.label}</span>
                {language === lang.code && <span>Active</span>}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          className="med-icon-btn"
          aria-label="Notifications"
          aria-expanded={openMenu === 'notif'}
          onClick={() => setOpenMenu((prev) => (prev === 'notif' ? null : 'notif'))}
        >
          <BellIcon size={19} />
          {unreadCount > 0 && (
            <span className="med-notif-badge" aria-label={`${unreadCount} unread`}>
              {unreadCount}
            </span>
          )}
        </button>

        {openMenu === 'notif' && (
          <NotificationPanel
            copy={copy}
            notifications={notifications}
            onMarkAllRead={onMarkAllRead}
            onClearAll={onClearNotifications}
          />
        )}

        <button
          type="button"
          className="med-profile-btn"
          aria-label="User profile menu"
          aria-expanded={openMenu === 'profile'}
          onClick={() => setOpenMenu((prev) => (prev === 'profile' ? null : 'profile'))}
        >
          <UserIcon size={18} />
        </button>

        {openMenu === 'profile' && (
          <ProfileMenu
            backendStatus={backendStatus}
            onOpenAccount={() => {
              setOpenMenu(null);
              onOpenAccount();
            }}
            onOpenSettings={() => {
              setOpenMenu(null);
              onOpenSettings();
            }}
            onOpenTool={(tab) => {
              setOpenMenu(null);
              onOpenToolsModal(tab);
            }}
          />
        )}
      </div>
    </header>
  );
}
