export default function ProfileMenu({
  backendStatus,
  onOpenAccount,
  onOpenSettings,
  onOpenTool,
}) {
  return (
    <div className="med-popover" role="menu" aria-label="Account and healthcare tools">
      <div className="med-popover-header">
        <div>
          <p className="med-popover-title">Guest Session</p>
          <span style={{ fontSize: '11.5px', color: '#727272' }}>
            Backend: {backendStatus === 'online' ? 'Connected' : backendStatus === 'checking' ? 'Checking...' : 'Offline'}
          </span>
        </div>
      </div>

      <button type="button" className="med-popover-item" role="menuitem" onClick={onOpenAccount}>
        <span>My Account & Privacy</span>
      </button>
      <button type="button" className="med-popover-item" role="menuitem" onClick={onOpenSettings}>
        <span>Settings</span>
      </button>

      <div style={{ borderTop: '1px solid #E4EBF0', margin: '6px 0' }} />

      <button
        type="button"
        className="med-popover-item"
        role="menuitem"
        onClick={() => onOpenTool('ocr')}
      >
        <span>Medical Report & Rx OCR</span>
      </button>
      <button
        type="button"
        className="med-popover-item"
        role="menuitem"
        onClick={() => onOpenTool('pharmacies')}
      >
        <span>Pharmacy Discovery & Orders</span>
      </button>
      <button
        type="button"
        className="med-popover-item"
        role="menuitem"
        onClick={() => onOpenTool('ingest')}
      >
        <span>Upload Knowledge Document</span>
      </button>
      <button
        type="button"
        className="med-popover-item"
        role="menuitem"
        onClick={() => onOpenTool('services')}
      >
        <span>Appointments & Hospitals</span>
        <span className="med-pill-badge is-warn">Planned</span>
      </button>
    </div>
  );
}
