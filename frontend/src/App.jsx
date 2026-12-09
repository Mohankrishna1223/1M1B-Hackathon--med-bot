import { useState } from 'react'
import './App.css'

const API_BASE = 'http://127.0.0.1:8000'

export default function App() {
  const [activeTab, setActiveTab] = useState('chat')
  const [language, setLanguage] = useState('en-IN')

  // Chat state
  const [messages, setMessages] = useState([
    { role: 'bot', text: 'Namaste! I am Juno, your Medicare RAG assistant. Ask me anything or upload a prescription.' },
  ])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [listening, setListening] = useState(false)

  // OCR & Prescription state
  const [ocrResult, setOcrResult] = useState(null)
  const [validationResult, setValidationResult] = useState(null)

  // Pharmacy & Order state
  const [pharmacies, setPharmacies] = useState([])
  const [orderResult, setOrderResult] = useState(null)
  const [patientName, setPatientName] = useState('Patient')
  const [deliveryAddress, setDeliveryAddress] = useState('Bengaluru, India')

  const speakText = (text) => {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language
    window.speechSynthesis.speak(utterance)
  }

  const startVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert('Voice recognition is not supported in this browser.')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = language
    recognition.interimResults = false
    setListening(true)

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript
      setQuery(transcript)
      setListening(false)
    }
    recognition.onerror = () => setListening(false)
    recognition.onend = () => setListening(false)
    recognition.start()
  }

  const handleSendChat = async () => {
    if (!query.trim()) return
    const userMsg = query.trim()
    setMessages((prev) => [...prev, { role: 'user', text: userMsg }])
    setQuery('')
    setLoading(true)

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: userMsg }),
      })
      const data = await res.json()
      const reply = data.answer || data.detail || 'No response.'
      setMessages((prev) => [...prev, { role: 'bot', text: reply }])
      speakText(reply)
    } catch {
      setMessages((prev) => [...prev, { role: 'bot', text: 'Error connecting to backend.' }])
    } finally {
      setLoading(false)
    }
  }

  const handleUploadPrescription = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true)
    setOcrResult(null)
    setValidationResult(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await fetch(`${API_BASE}/ocr`, { method: 'POST', body: formData })
      const data = await res.json()
      setOcrResult(data)
    } catch {
      alert('Failed to process prescription.')
    } finally {
      setLoading(false)
    }
  }

  const handleValidatePrescription = async () => {
    if (!ocrResult?.medicines?.length) return
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/validate-prescription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medicines: ocrResult.medicines }),
      })
      const data = await res.json()
      setValidationResult(data)
    } catch {
      alert('Validation failed.')
    } finally {
      setLoading(false)
    }
  }

  const handleFindPharmacies = async () => {
    const medNames = (ocrResult?.medicines || []).map((m) => m.name)
    if (!medNames.length) return
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/pharmacies/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medicines: medNames }),
      })
      const data = await res.json()
      setPharmacies(data.pharmacies || [])
      setActiveTab('pharmacy')
    } catch {
      alert('Pharmacy search failed.')
    } finally {
      setLoading(false)
    }
  }

  const handlePlaceOrder = async (pharmacy) => {
    const approved = window.confirm(
      `Human-in-the-Loop Confirmation:\nPlace order at ${pharmacy.name} for ₹${pharmacy.estimated_total_inr}?`
    )
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pharmacy_id: pharmacy.pharmacy_id,
          pharmacy_name: pharmacy.name,
          medicines: pharmacy.available_medicines,
          patient_name: patientName,
          delivery_address: deliveryAddress,
          human_approved: approved,
        }),
      })
      const data = await res.json()
      setOrderResult(data)
    } catch {
      alert('Order placement failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app-container">
      <header className="header">
        <h1>Juno Medicare Multi-Agent RAG</h1>
        <select
          className="lang-select"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          aria-label="Voice Language"
        >
          <option value="en-IN">English (India)</option>
          <option value="hi-IN">Hindi (हिन्दी)</option>
          <option value="te-IN">Telugu (తెలుగు)</option>
          <option value="ta-IN">Tamil (தமிழ்)</option>
          <option value="kn-IN">Kannada (ಕನ್ನಡ)</option>
        </select>
      </header>

      <div className="tabs">
        <button className={`tab-btn ${activeTab === 'chat' ? 'active' : ''}`} onClick={() => setActiveTab('chat')}>
          RAG Chat & Voice
        </button>
        <button className={`tab-btn ${activeTab === 'ocr' ? 'active' : ''}`} onClick={() => setActiveTab('ocr')}>
          Prescription OCR
        </button>
        <button className={`tab-btn ${activeTab === 'pharmacy' ? 'active' : ''}`} onClick={() => setActiveTab('pharmacy')}>
          Pharmacies & Order
        </button>
      </div>

      {activeTab === 'chat' && (
        <div className="card">
          <div className="chat-box">
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>
                {m.text}
              </div>
            ))}
          </div>
          <div className="input-row">
            <input
              type="text"
              placeholder="Ask about Medicare, medicines, or symptoms..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
            />
            <button className="btn secondary" onClick={startVoiceInput} disabled={listening}>
              {listening ? 'Listening...' : '🎤 Voice'}
            </button>
            <button className="btn" onClick={handleSendChat} disabled={loading}>
              {loading ? 'Sending...' : 'Send'}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'ocr' && (
        <div className="card">
          <h2>Upload Prescription (Image or PDF)</h2>
          <p style={{ color: 'var(--muted)', marginBottom: '12px' }}>
            Extracts medicines using Document OCR Agent and validates with Human-in-the-Loop safety.
          </p>
          <input type="file" accept=".png,.jpg,.jpeg,.webp,.pdf" onChange={handleUploadPrescription} />

          {ocrResult && (
            <div style={{ marginTop: '16px' }}>
              <span className="badge">Human-in-the-Loop Review Required</span>
              <p><strong>Doctor:</strong> {ocrResult.doctor_name || 'N/A'}</p>
              <p><strong>Patient:</strong> {ocrResult.patient_name || 'N/A'}</p>
              <ul style={{ margin: '8px 0 12px 20px' }}>
                {(ocrResult.medicines || []).map((m, idx) => (
                  <li key={idx}>
                    {m.name} — {m.dosage || 'N/A'} ({m.frequency || 'N/A'})
                  </li>
                ))}
              </ul>
              <div className="input-row">
                <button className="btn" onClick={handleValidatePrescription} disabled={loading}>
                  Validate Prescription
                </button>
                <button className="btn success" onClick={handleFindPharmacies} disabled={loading}>
                  Find Nearby Pharmacies
                </button>
              </div>
            </div>
          )}

          {validationResult && (
            <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
              <h3>Validation Result</h3>
              <p><strong>Valid:</strong> {validationResult.is_valid ? 'Yes' : 'Needs Review'}</p>
              {validationResult.warnings?.length > 0 && (
                <p style={{ color: 'var(--warning)' }}>Warnings: {validationResult.warnings.join(', ')}</p>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'pharmacy' && (
        <div className="card">
          <h2>Nearby Medical Stores & Delivery</h2>
          <div className="input-row" style={{ margin: '10px 0' }}>
            <input
              type="text"
              placeholder="Patient Name"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
            />
            <input
              type="text"
              placeholder="Delivery Address"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
            />
          </div>

          {pharmacies.length === 0 && (
            <p style={{ color: 'var(--muted)' }}>
              Upload a prescription in the OCR tab first to search nearby pharmacies.
            </p>
          )}

          {pharmacies.map((p) => (
            <div key={p.pharmacy_id} className="pharmacy-item">
              <div>
                <strong>{p.name}</strong> ({p.distance_km} km)
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>{p.address}</div>
                <div style={{ fontSize: '0.85rem' }}>
                  In stock: {p.match_count} | Est. Total: ₹{p.estimated_total_inr}
                </div>
              </div>
              <button className="btn success" onClick={() => handlePlaceOrder(p)} disabled={loading}>
                Order & Deliver
              </button>
            </div>
          ))}

          {orderResult && (
            <div style={{ marginTop: '16px', padding: '12px', background: '#0f172a', borderRadius: '8px' }}>
              <h3>Order Status: {orderResult.status}</h3>
              <p>Order ID: {orderResult.order_id} | Total: ₹{orderResult.total_inr}</p>
              {orderResult.delivery && (
                <p>
                  Delivery Partner: {orderResult.delivery.partner} ({orderResult.delivery.driver_name}) — ETA{' '}
                  {orderResult.delivery.eta_minutes} mins | Tracking: {orderResult.delivery.tracking_id}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
