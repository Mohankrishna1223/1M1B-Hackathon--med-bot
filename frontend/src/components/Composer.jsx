import { useEffect, useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import {
  MicIcon,
  PaperclipIcon,
  SendPlaneIcon,
  ShieldCheckIcon,
} from './Icons';

export default function Composer({
  copy,
  language,
  value,
  onChange,
  onSend,
  onUploadOcr,
  onUploadIngest,
  disabled,
  uploadingLabel,
}) {
  const [attachOpen, setAttachOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState('');
  const attachRef = useRef(null);
  const ocrInputRef = useRef(null);
  const ingestInputRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (attachRef.current && !attachRef.current.contains(e.target)) {
        setAttachOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
  }

  function handleToggleMic() {
    setVoiceMessage('');
    if (isRecording && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsRecording(false);
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceMessage(
        'Voice transcription is not supported in this browser. Please type your question below.'
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      const langObj =
        SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];
      recognition.lang = langObj.speechCode;
      recognition.interimResults = true;
      recognition.continuous = false;

      const baseText = value ? `${value.trim()} ` : '';
      recognition.onstart = () => {
        setIsRecording(true);
        setVoiceMessage('Listening... Speak clearly, then edit or send.');
      };
      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0].transcript;
        }
        onChange(`${baseText}${transcript}`.trimStart());
      };
      recognition.onerror = (event) => {
        setIsRecording(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceMessage(
            'Microphone permission was denied. Allow mic access in browser settings or type your message.'
          );
        } else {
          setVoiceMessage(
            `Voice input stopped (${event.error || 'unavailable'}). You can type your message directly.`
          );
        }
      };
      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsRecording(false);
      setVoiceMessage('Unable to start microphone input. Please type your question.');
    }
  }

  function handleOcrFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAttachOpen(false);
    if (file) onUploadOcr(file);
  }

  function handleIngestFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAttachOpen(false);
    if (file) onUploadIngest(file);
  }

  return (
    <div className="med-composer-area">
      <div className="med-composer-inner" ref={attachRef}>
        {attachOpen && (
          <div className="med-attach-menu" role="menu" aria-label="Attachment options">
            <div className="med-popover-header">
              <p className="med-popover-title">Upload to Med</p>
            </div>
            <button
              type="button"
              className="med-popover-item"
              role="menuitem"
              onClick={() => ocrInputRef.current?.click()}
            >
              <span>
                <strong style={{ display: 'block', fontSize: '13px' }}>
                  Prescription / Report OCR
                </strong>
                <span style={{ fontSize: '11.5px', color: '#727272' }}>
                  PNG, JPG, WEBP, or PDF
                </span>
              </span>
            </button>
            <button
              type="button"
              className="med-popover-item"
              role="menuitem"
              onClick={() => ingestInputRef.current?.click()}
            >
              <span>
                <strong style={{ display: 'block', fontSize: '13px' }}>
                  Knowledge Document Ingest
                </strong>
                <span style={{ fontSize: '11.5px', color: '#727272' }}>
                  PDF, TXT, or MD for RAG
                </span>
              </span>
            </button>
          </div>
        )}

        {(voiceMessage || uploadingLabel) && (
          <div className="med-voice-banner" role="status" aria-live="polite">
            <span>{uploadingLabel || voiceMessage}</span>
            {!uploadingLabel && (
              <button
                type="button"
                className="med-popover-link"
                onClick={() => setVoiceMessage('')}
              >
                Dismiss
              </button>
            )}
          </div>
        )}

        <input
          ref={ocrInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
          onChange={handleOcrFileChange}
          hidden
          aria-label="Upload prescription or medical report for OCR"
        />
        <input
          ref={ingestInputRef}
          type="file"
          accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
          onChange={handleIngestFileChange}
          hidden
          aria-label="Upload healthcare document for knowledge base"
        />

        <form className="med-composer" onSubmit={handleSubmit}>
          <button
            type="button"
            className="med-composer-tool"
            aria-label={copy.attachLabel}
            aria-expanded={attachOpen}
            title={copy.attachLabel}
            disabled={disabled}
            onClick={() => setAttachOpen((prev) => !prev)}
          >
            <PaperclipIcon size={19} />
          </button>

          <button
            type="button"
            className={`med-composer-tool ${isRecording ? 'is-recording' : ''}`}
            aria-label={isRecording ? copy.stopMicLabel : copy.micLabel}
            title={isRecording ? copy.stopMicLabel : copy.micLabel}
            onClick={handleToggleMic}
          >
            <MicIcon size={19} />
          </button>

          <input
            type="text"
            className="med-composer-input"
            placeholder={copy.inputPlaceholder}
            aria-label={copy.inputPlaceholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
          />

          <button
            type="submit"
            className="med-send-btn"
            aria-label={copy.sendLabel}
            title={copy.sendLabel}
            disabled={disabled || !value.trim()}
          >
            <SendPlaneIcon size={18} />
          </button>
        </form>

        <p className="med-disclaimer">
          <ShieldCheckIcon size={16} />
          <span>{copy.disclaimer}</span>
        </p>
      </div>
    </div>
  );
}
