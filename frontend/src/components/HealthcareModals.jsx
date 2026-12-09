import { useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import { CloseIcon } from './Icons';

export function AccountModal({ onClose, onOpenTools, backendStatus }) {
  return (
    <div className="med-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="med-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="med-modal-header">
          <h2 id="account-modal-title" className="med-modal-title">
            My Account
          </h2>
          <button type="button" className="med-icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="med-modal-body">
          <div className="med-section-box">
            <h4>Session & Account Status</h4>
            <p>
              You are using <strong>Med</strong> in an unauthenticated local session. Patient
              registration and login (<code>/patients</code>) are not yet connected in the current
              backend, so no personal profile details are invented or stored on disk.
            </p>
            <p>
              Backend connection status:{' '}
              <strong>
                {backendStatus === 'online'
                  ? 'Connected (FastAPI)'
                  : backendStatus === 'checking'
                    ? 'Checking...'
                    : 'Offline / Unreachable'}
              </strong>
            </p>
          </div>

          <div className="med-section-box">
            <h4>Privacy & Data Handling</h4>
            <p>
              Conversation messages are kept in session memory only and are not persisted to{' '}
              <code>localStorage</code>. Uploaded prescriptions and documents are sent only to your
              configured Med FastAPI endpoints (<code>/ocr</code> and <code>/ingest</code>).
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="med-btn is-primary"
              onClick={() => {
                onClose();
                onOpenTools('ocr');
              }}
            >
              Open Healthcare Tools
            </button>
            <button type="button" className="med-btn" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  onClose,
  language,
  onChangeLanguage,
  speakEnabled,
  onToggleSpeak,
  backendStatus,
  onRefreshHealth,
  onClearChats,
}) {
  return (
    <div className="med-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="med-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="med-modal-header">
          <h2 id="settings-modal-title" className="med-modal-title">
            Settings
          </h2>
          <button type="button" className="med-icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="med-modal-body">
          <div className="med-section-box">
            <h4>Interface Language</h4>
            <p>
              Select interface language. Note: Backend Medicare RAG knowledge responses depend on
              ingested documents and are not guaranteed to be translated automatically.
            </p>
            <div className="med-tabs">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`med-tab ${language === lang.code ? 'is-active' : ''}`}
                  onClick={() => onChangeLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="med-section-box">
            <h4>Voice Read-Aloud (Browser Speech Synthesis)</h4>
            <p>
              Show a &ldquo;Listen&rdquo; action on assistant replies using your browser&apos;s
              built-in text-to-speech when available.
            </p>
            <div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={speakEnabled}
                  onChange={(e) => onToggleSpeak(e.target.checked)}
                />
                <span>Enable &ldquo;Listen&rdquo; button on assistant messages</span>
              </label>
            </div>
          </div>

          <div className="med-section-box">
            <h4>Backend Health & Session</h4>
            <p>
              FastAPI status (<code>GET /</code>):{' '}
              <strong>
                {backendStatus === 'online'
                  ? 'Connected'
                  : backendStatus === 'checking'
                    ? 'Checking...'
                    : 'Offline'}
              </strong>
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="med-btn" onClick={onRefreshHealth}>
                Re-check Backend
              </button>
              <button
                type="button"
                className="med-btn"
                onClick={() => {
                  onClearChats();
                  onClose();
                }}
              >
                Reset Session Conversations
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HealthcareToolsModal({
  initialTab = 'ocr',
  onClose,
  onRunOcr,
  onRunIngest,
  onSearchPharmacies,
  onLookupOrder,
  busy,
}) {
  const [tab, setTab] = useState(initialTab);
  const [medInput, setMedInput] = useState('Paracetamol, Metformin');
  const [pincode, setPincode] = useState('560001');
  const [orderId, setOrderId] = useState('');

  return (
    <div className="med-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="med-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tools-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="med-modal-header">
          <h2 id="tools-modal-title" className="med-modal-title">
            Med Healthcare Services
          </h2>
          <button type="button" className="med-icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="med-modal-body">
          <div className="med-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ocr'}
              className={`med-tab ${tab === 'ocr' ? 'is-active' : ''}`}
              onClick={() => setTab('ocr')}
            >
              Rx / Report OCR
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'pharmacies'}
              className={`med-tab ${tab === 'pharmacies' ? 'is-active' : ''}`}
              onClick={() => setTab('pharmacies')}
            >
              Pharmacies & Orders
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ingest'}
              className={`med-tab ${tab === 'ingest' ? 'is-active' : ''}`}
              onClick={() => setTab('ingest')}
            >
              Knowledge Ingest
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'services'}
              className={`med-tab ${tab === 'services' ? 'is-active' : ''}`}
              onClick={() => setTab('services')}
            >
              Appointments & Doctors
            </button>
          </div>

          {tab === 'ocr' && (
            <div className="med-section-box">
              <h4>Medical Report & Prescription OCR (<code>POST /ocr</code>)</h4>
              <p>
                Upload a prescription or lab report (PNG, JPG, WEBP, or PDF). Extracted data is
                posted into your active chat so you can review, edit, and run prescription
                validation (<code>POST /validate-prescription</code>).
              </p>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onRunOcr(file);
                    onClose();
                  }
                }}
              />
            </div>
          )}

          {tab === 'pharmacies' && (
            <>
              <div className="med-section-box">
                <h4>Search Pharmacies (<code>POST /pharmacies/search</code>)</h4>
                <p>
                  Searches the backend sample pharmacy inventory (Bengaluru stores). Results appear
                  directly in your chat where you can create and confirm an order.
                </p>
                <div>
                  <label className="med-field-label">Medicines (comma-separated)</label>
                  <input
                    className="med-field-input"
                    value={medInput}
                    onChange={(e) => setMedInput(e.target.value)}
                  />
                </div>
                <div>
                  <label className="med-field-label">Pincode (optional)</label>
                  <input
                    className="med-field-input"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                  />
                </div>
                <div>
                  <button
                    type="button"
                    className="med-btn is-primary"
                    disabled={busy || !medInput.trim()}
                    onClick={() => {
                      const meds = medInput
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      onSearchPharmacies({ medicines: meds, pincode: pincode.trim() || null });
                      onClose();
                    }}
                  >
                    Search Pharmacies
                  </button>
                </div>
              </div>

              <div className="med-section-box">
                <h4>Track Existing Order (<code>GET /orders/&#123;order_id&#125;</code>)</h4>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    className="med-field-input"
                    placeholder="Enter Order ID (e.g. ORD-1A2B3C4D)"
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                  />
                  <button
                    type="button"
                    className="med-btn"
                    disabled={busy || !orderId.trim()}
                    onClick={() => {
                      onLookupOrder(orderId.trim());
                      onClose();
                    }}
                  >
                    Track
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'ingest' && (
            <div className="med-section-box">
              <h4>Upload Medicare Knowledge Document (<code>POST /ingest</code>)</h4>
              <p>
                Upload a <code>.pdf</code>, <code>.txt</code>, or <code>.md</code> document to chunk,
                embed via Voyage AI, and upsert into the Pinecone knowledge base used by{' '}
                <code>POST /chat</code>.
              </p>
              <input
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onRunIngest(file);
                    onClose();
                  }
                }}
              />
            </div>
          )}

          {tab === 'services' && (
            <>
              <div className="med-section-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4>Appointment Assistance</h4>
                  <span className="med-pill-badge is-warn">Unavailable / Planned</span>
                </div>
                <p>
                  Specialty selection, provider scheduling, real-time slot availability, and booking
                  confirmation require a backend appointment API that is not yet implemented in this
                  repository.
                </p>
              </div>

              <div className="med-section-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4>Doctor & Hospital Directory</h4>
                  <span className="med-pill-badge is-warn">Unavailable / Planned</span>
                </div>
                <p>
                  Verified doctor profiles, hospital locations, directions, and external booking
                  links are not yet connected to a live hospital directory API.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
