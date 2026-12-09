import { useEffect, useRef, useState } from 'react';
import { MedBubbleIcon } from './Icons';

function OcrCard({ data, onValidate, onSearchPharmacies, busy }) {
  const [medicines, setMedicines] = useState(
    Array.isArray(data.medicines) ? data.medicines : []
  );
  const [patientAge, setPatientAge] = useState('');
  const [allergies, setAllergies] = useState('');
  const [conditions, setConditions] = useState('');
  const [showRaw, setShowRaw] = useState(false);

  function updateMed(idx, field, val) {
    setMedicines((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  }

  function addMedRow() {
    setMedicines((prev) => [
      ...prev,
      { name: '', dosage: '', frequency: '', duration: '' },
    ]);
  }

  function removeMedRow(idx) {
    setMedicines((prev) => prev.filter((_, i) => i !== idx));
  }

  const validMedicines = medicines.filter((m) => (m.name || '').trim());

  return (
    <div className="med-structured-card">
      <div className="med-card-banner-warn">
        <strong>Human Review Required:</strong> Verify all OCR-extracted medicine names and
        dosages against the original document before validation or ordering.
      </div>

      <div className="med-field-grid">
        <div>
          <span className="med-field-label">Patient</span>
          <div style={{ fontSize: '13px', fontWeight: 600 }}>
            {data.patient_name || 'Not detected'}
          </div>
        </div>
        <div>
          <span className="med-field-label">Doctor</span>
          <div style={{ fontSize: '13px', fontWeight: 600 }}>
            {data.doctor_name || 'Not detected'}
          </div>
        </div>
        <div>
          <span className="med-field-label">Date</span>
          <div style={{ fontSize: '13px', fontWeight: 600 }}>
            {data.date || 'Not detected'}
          </div>
        </div>
      </div>

      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '6px',
          }}
        >
          <span className="med-field-label" style={{ marginBottom: 0 }}>
            Extracted Medicines (Editable)
          </span>
          <button type="button" className="med-popover-link" onClick={addMedRow}>
            + Add row
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {medicines.length === 0 ? (
            <p style={{ margin: 0, fontSize: '12.5px', color: '#727272' }}>
              No structured medicines detected. You can add rows manually or view raw OCR text.
            </p>
          ) : (
            medicines.map((med, idx) => (
              <div key={idx} className="med-med-row">
                <input
                  className="med-field-input"
                  placeholder="Medicine name"
                  aria-label="Medicine name"
                  value={med.name || ''}
                  onChange={(e) => updateMed(idx, 'name', e.target.value)}
                />
                <input
                  className="med-field-input"
                  placeholder="Dosage"
                  aria-label="Dosage"
                  value={med.dosage || ''}
                  onChange={(e) => updateMed(idx, 'dosage', e.target.value)}
                />
                <input
                  className="med-field-input"
                  placeholder="Frequency"
                  aria-label="Frequency"
                  value={med.frequency || ''}
                  onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                />
                <input
                  className="med-field-input"
                  placeholder="Duration"
                  aria-label="Duration"
                  value={med.duration || ''}
                  onChange={(e) => updateMed(idx, 'duration', e.target.value)}
                />
                <button
                  type="button"
                  className="med-btn"
                  style={{ padding: '6px 10px' }}
                  aria-label="Remove medicine row"
                  onClick={() => removeMedRow(idx)}
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="med-field-grid">
        <div>
          <label className="med-field-label">Patient Age (Optional)</label>
          <input
            type="number"
            min="0"
            max="120"
            className="med-field-input"
            placeholder="e.g. 42"
            value={patientAge}
            onChange={(e) => setPatientAge(e.target.value)}
          />
        </div>
        <div>
          <label className="med-field-label">Allergies (Comma-separated)</label>
          <input
            className="med-field-input"
            placeholder="e.g. Penicillin"
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
          />
        </div>
        <div>
          <label className="med-field-label">Conditions (Comma-separated)</label>
          <input
            className="med-field-input"
            placeholder="e.g. Diabetes"
            value={conditions}
            onChange={(e) => setConditions(e.target.value)}
          />
        </div>
      </div>

      {data.notes && (
        <p style={{ margin: 0, fontSize: '12.5px', color: '#4E5D6C' }}>
          <strong>Notes:</strong> {data.notes}
        </p>
      )}

      {data.raw_text && (
        <div>
          <button
            type="button"
            className="med-popover-link"
            onClick={() => setShowRaw((prev) => !prev)}
          >
            {showRaw ? 'Hide raw OCR text' : 'View raw OCR text'}
          </button>
          {showRaw && (
            <pre
              style={{
                marginTop: '6px',
                padding: '10px',
                background: '#FFFFFF',
                border: '1px solid #E4EBF0',
                borderRadius: '8px',
                fontSize: '12px',
                whiteSpace: 'pre-wrap',
                overflowX: 'auto',
              }}
            >
              {data.raw_text}
            </pre>
          )}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <button
          type="button"
          className="med-btn is-primary"
          disabled={busy || validMedicines.length === 0}
          onClick={() =>
            onValidate({
              medicines: validMedicines,
              patient_age: patientAge ? Number(patientAge) : null,
              allergies: allergies
                ? allergies.split(',').map((s) => s.trim()).filter(Boolean)
                : null,
              conditions: conditions
                ? conditions.split(',').map((s) => s.trim()).filter(Boolean)
                : null,
            })
          }
        >
          Validate Prescription
        </button>

        <button
          type="button"
          className="med-btn"
          disabled={busy || validMedicines.length === 0}
          onClick={() => onSearchPharmacies(validMedicines.map((m) => m.name))}
        >
          Find Nearby Pharmacies
        </button>
      </div>
    </div>
  );
}

function ValidationCard({ data, onSearchPharmacies, busy }) {
  const meds = Array.isArray(data.validated_medicines) ? data.validated_medicines : [];
  const warnings = Array.isArray(data.warnings) ? data.warnings : [];
  const interactions = Array.isArray(data.interactions) ? data.interactions : [];

  return (
    <div className="med-structured-card">
      <div className="med-card-banner-warn">
        <strong>Pharmacist & Doctor Review Required:</strong> AI validation is informational only
        and does not replace a licensed clinician or pharmacist.
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
        <span className={`med-pill-badge ${data.is_valid ? '' : 'is-warn'}`}>
          {data.is_valid ? 'Structure & Dosage Checked' : 'Needs Review'}
        </span>
        {data.pharmacist_review_required && (
          <span className="med-pill-badge is-warn">Pharmacist Review Required</span>
        )}
      </div>

      {meds.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {meds.map((m, idx) => (
            <div key={idx} className="med-pharmacy-card">
              <div className="med-pharmacy-top">
                <div>
                  <strong style={{ fontSize: '13.5px' }}>{m.name}</strong>
                  {m.generic_name && (
                    <span style={{ fontSize: '12px', color: '#727272', marginLeft: '8px' }}>
                      Generic: {m.generic_name}
                    </span>
                  )}
                </div>
                <span
                  className={`med-pill-badge ${m.dosage_status === 'ok' ? '' : 'is-warn'}`}
                >
                  {m.dosage_status || 'check_needed'}
                </span>
              </div>
              {m.notes && (
                <p style={{ margin: 0, fontSize: '12.5px', color: '#4E5D6C' }}>{m.notes}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {warnings.length > 0 && (
        <div>
          <span className="med-field-label">Warnings</span>
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px', fontSize: '12.5px' }}>
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {interactions.length > 0 && (
        <div>
          <span className="med-field-label">Possible Interactions</span>
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px', fontSize: '12.5px' }}>
            {interactions.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {meds.length > 0 && (
        <div>
          <button
            type="button"
            className="med-btn is-primary"
            disabled={busy}
            onClick={() => onSearchPharmacies(meds.map((m) => m.name).filter(Boolean))}
          >
            Search Nearby Pharmacies
          </button>
        </div>
      )}
    </div>
  );
}

function PharmacyCard({ data, onPlaceOrder, busy }) {
  const pharmacies = Array.isArray(data.pharmacies) ? data.pharmacies : [];
  const [selectedPharmacy, setSelectedPharmacy] = useState(null);
  const [patientName, setPatientName] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  return (
    <div className="med-structured-card">
      <div className="med-card-banner-info">
        <strong>Sample Pharmacy Inventory Notice:</strong> Results below come from the backend
        sample pharmacy dataset (Bengaluru demo stores) and do not represent live retail API stock.
      </div>

      {pharmacies.length === 0 ? (
        <p style={{ margin: 0, fontSize: '13px', color: '#727272' }}>
          No pharmacies matched within the requested distance.
        </p>
      ) : (
        pharmacies.map((ph) => (
          <div key={ph.pharmacy_id} className="med-pharmacy-card">
            <div className="med-pharmacy-top">
              <div>
                <strong style={{ fontSize: '14px' }}>{ph.name}</strong>
                <div style={{ fontSize: '12px', color: '#727272' }}>
                  {ph.address} (PIN: {ph.pincode}) · {ph.distance_km} km · {ph.phone}
                </div>
              </div>
              <span className="med-pill-badge">
                {ph.match_count} matched · INR {ph.estimated_total_inr}
              </span>
            </div>

            {ph.available_medicines?.length > 0 && (
              <div style={{ fontSize: '12.5px' }}>
                <strong>In sample stock:</strong>{' '}
                {ph.available_medicines
                  .map((m) => `${m.name} (INR ${m.price_inr})`)
                  .join(', ')}
              </div>
            )}

            {ph.unavailable_medicines?.length > 0 && (
              <div style={{ fontSize: '12.5px', color: '#B7791F' }}>
                <strong>Unavailable:</strong> {ph.unavailable_medicines.join(', ')}
              </div>
            )}

            {ph.available_medicines?.length > 0 && (
              <div>
                <button
                  type="button"
                  className="med-btn"
                  disabled={busy}
                  onClick={() =>
                    setSelectedPharmacy(
                      selectedPharmacy?.pharmacy_id === ph.pharmacy_id ? null : ph
                    )
                  }
                >
                  {selectedPharmacy?.pharmacy_id === ph.pharmacy_id
                    ? 'Cancel Order Draft'
                    : 'Create Order Draft'}
                </button>
              </div>
            )}

            {selectedPharmacy?.pharmacy_id === ph.pharmacy_id && (
              <div
                style={{
                  marginTop: '6px',
                  paddingTop: '10px',
                  borderTop: '1px solid #E4EBF0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div className="med-field-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div>
                    <label className="med-field-label">Patient Name</label>
                    <input
                      className="med-field-input"
                      placeholder="Full name"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="med-field-label">Delivery Address</label>
                    <input
                      className="med-field-input"
                      placeholder="Street, area, PIN"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="med-btn is-primary"
                    disabled={busy || !patientName.trim() || !deliveryAddress.trim()}
                    onClick={() => {
                      onPlaceOrder({
                        pharmacy_id: ph.pharmacy_id,
                        pharmacy_name: ph.name,
                        medicines: ph.available_medicines,
                        patient_name: patientName.trim(),
                        delivery_address: deliveryAddress.trim(),
                        human_approved: false,
                      });
                      setSelectedPharmacy(null);
                    }}
                  >
                    Submit Pending Approval Order
                  </button>
                </div>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

function OrderCard({ data, onConfirmDispatch, onRefreshOrder, busy }) {
  const isPending = data.status === 'pending_human_approval' || data.requires_human_approval;

  return (
    <div className="med-structured-card">
      <div className={isPending ? 'med-card-banner-warn' : 'med-card-banner-info'}>
        <strong>
          {isPending ? 'Pending Human Approval:' : 'Order Confirmed:'}
        </strong>{' '}
        {data.message}
      </div>

      <div className="med-field-grid">
        <div>
          <span className="med-field-label">Order ID</span>
          <div style={{ fontSize: '13px', fontWeight: 600 }}>{data.order_id}</div>
        </div>
        <div>
          <span className="med-field-label">Pharmacy</span>
          <div style={{ fontSize: '13px', fontWeight: 600 }}>{data.pharmacy_name}</div>
        </div>
        <div>
          <span className="med-field-label">Total</span>
          <div style={{ fontSize: '13px', fontWeight: 600 }}>INR {data.total_inr}</div>
        </div>
      </div>

      {data.delivery && (
        <div className="med-pharmacy-card">
          <strong style={{ fontSize: '13px' }}>Delivery Partner Assigned</strong>
          <div style={{ fontSize: '12.5px', color: '#4E5D6C' }}>
            Tracking: <strong>{data.delivery.tracking_id}</strong> · Partner:{' '}
            {data.delivery.partner} · Driver: {data.delivery.driver_name} (
            {data.delivery.driver_phone}) · ETA: {data.delivery.eta_minutes} mins · Status:{' '}
            {data.delivery.delivery_status}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {isPending && (
          <button
            type="button"
            className="med-btn is-primary"
            disabled={busy}
            onClick={() =>
              onConfirmDispatch({
                pharmacy_id: data.pharmacy_id,
                pharmacy_name: data.pharmacy_name,
                medicines: data.medicines,
                patient_name: data.patient_name,
                delivery_address: data.delivery_address,
                human_approved: true,
              })
            }
          >
            Confirm & Dispatch Order
          </button>
        )}
        <button
          type="button"
          className="med-btn"
          disabled={busy}
          onClick={() => onRefreshOrder(data.order_id)}
        >
          Check Order Status
        </button>
      </div>
    </div>
  );
}

export default function ChatMessages({
  conversation,
  isLoading,
  speakEnabled,
  onSelectStarter,
  onRetryMessage,
  onOpenTool,
  onValidatePrescription,
  onSearchPharmacies,
  onPlaceOrder,
  onRefreshOrder,
}) {
  const bottomRef = useRef(null);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation?.messages?.length, isLoading]);

  function handleCopy(id, text) {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    });
  }

  function handleSpeak(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utter);
  }

  return (
    <div className="med-chat-thread" role="log" aria-live="polite" aria-label="Chat messages">
      {conversation.starterPrompts?.length > 0 && (
        <div className="med-topic-banner">
          <div className="med-topic-banner-head">
            <div>
              <h3 className="med-topic-title">{conversation.title}</h3>
              {conversation.description && (
                <p className="med-topic-desc">{conversation.description}</p>
              )}
            </div>
            {conversation.categoryId === 'medicine_info' && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="med-btn"
                  onClick={() => onOpenTool('ocr')}
                >
                  Scan Prescription (OCR)
                </button>
                <button
                  type="button"
                  className="med-btn"
                  onClick={() => onOpenTool('pharmacies')}
                >
                  Find Pharmacies
                </button>
              </div>
            )}
          </div>
          <div className="med-starter-chips">
            {conversation.starterPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="med-starter-chip"
                disabled={isLoading}
                onClick={() => onSelectStarter(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {conversation.messages.map((msg) => {
        const isUser = msg.role === 'user';
        return (
          <div
            key={msg.id}
            className={`med-msg-row ${isUser ? 'is-user' : 'is-assistant'} ${
              msg.isError ? 'is-error' : ''
            }`}
          >
            {!isUser && (
              <div className="med-msg-avatar" aria-hidden="true">
                <MedBubbleIcon size={16} />
              </div>
            )}

            <div className="med-msg-content">
              <div className="med-bubble">
                {msg.text}

                {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                  <div className="med-sources">
                    <span className="med-sources-label">Sources:</span>
                    {msg.sources.map((src, idx) => (
                      <span key={idx} className="med-source-tag">
                        {src}
                      </span>
                    ))}
                  </div>
                )}

                {msg.cardType === 'ocr' && msg.cardData && (
                  <OcrCard
                    data={msg.cardData}
                    busy={isLoading}
                    onValidate={onValidatePrescription}
                    onSearchPharmacies={(meds) =>
                      onSearchPharmacies({ medicines: meds })
                    }
                  />
                )}

                {msg.cardType === 'validation' && msg.cardData && (
                  <ValidationCard
                    data={msg.cardData}
                    busy={isLoading}
                    onSearchPharmacies={(meds) =>
                      onSearchPharmacies({ medicines: meds })
                    }
                  />
                )}

                {msg.cardType === 'pharmacies' && msg.cardData && (
                  <PharmacyCard
                    data={msg.cardData}
                    busy={isLoading}
                    onPlaceOrder={onPlaceOrder}
                  />
                )}

                {msg.cardType === 'order' && msg.cardData && (
                  <OrderCard
                    data={msg.cardData}
                    busy={isLoading}
                    onConfirmDispatch={onPlaceOrder}
                    onRefreshOrder={onRefreshOrder}
                  />
                )}
              </div>

              <div className="med-msg-meta">
                <span>{msg.time}</span>
                {!isUser && msg.text && !msg.isError && (
                  <button
                    type="button"
                    className="med-msg-action"
                    onClick={() => handleCopy(msg.id, msg.text)}
                  >
                    {copiedId === msg.id ? 'Copied' : 'Copy'}
                  </button>
                )}
                {!isUser && speakEnabled && msg.text && !msg.isError && window.speechSynthesis && (
                  <button
                    type="button"
                    className="med-msg-action"
                    onClick={() => handleSpeak(msg.text)}
                  >
                    Listen
                  </button>
                )}
                {msg.isError && msg.retryQuery && (
                  <button
                    type="button"
                    className="med-msg-action"
                    onClick={() => onRetryMessage(msg.retryQuery)}
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {isLoading && (
        <div className="med-msg-row is-assistant" aria-label="Med is responding">
          <div className="med-msg-avatar" aria-hidden="true">
            <MedBubbleIcon size={16} />
          </div>
          <div className="med-msg-content">
            <div className="med-bubble">
              <div className="med-typing">
                <span />
                <span />
                <span />
              </div>
            </div>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
