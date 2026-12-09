export default function NotificationPanel({
  copy,
  notifications,
  onMarkAllRead,
  onClearAll,
}) {
  return (
    <div className="med-popover is-wide" role="dialog" aria-label={copy.notificationsTitle}>
      <div className="med-popover-header">
        <p className="med-popover-title">{copy.notificationsTitle}</p>
        <div style={{ display: 'flex', gap: '10px' }}>
          {notifications.some((n) => !n.read) && (
            <button type="button" className="med-popover-link" onClick={onMarkAllRead}>
              Mark read
            </button>
          )}
          {notifications.length > 0 && (
            <button type="button" className="med-popover-link" onClick={onClearAll}>
              {copy.clearAll}
            </button>
          )}
        </div>
      </div>

      {notifications.length === 0 ? (
        <p className="med-recent-empty" style={{ textAlign: 'center', padding: '16px 8px' }}>
          {copy.noNotifications}
        </p>
      ) : (
        <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`med-notif-item ${!item.read ? 'is-unread' : ''}`}
            >
              <div>{item.message}</div>
              <span className="med-notif-time">{item.time}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
