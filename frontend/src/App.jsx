import { useCallback, useEffect, useState } from 'react';
import {
  checkHealth,
  createOrder,
  extractPrescriptionOcr,
  getOrderStatus,
  ingestKnowledgeFile,
  searchPharmacies,
  sendChatQuery,
  validatePrescription,
} from './api/client';
import ChatMessages from './components/ChatMessages';
import Composer from './components/Composer';
import Header from './components/Header';
import {
  AccountModal,
  HealthcareToolsModal,
  SettingsModal,
} from './components/HealthcareModals';
import { HealthcareIllustration } from './components/Icons';
import Sidebar from './components/Sidebar';
import LoginPage from './components/LoginPage';
import WelcomeScreen from './components/WelcomeScreen';
import { getCopy } from './i18n/translations';

const INITIAL_CONVERSATIONS = [
  {
    id: 'recent-general-health',
    title: 'General health',
    categoryId: 'health_basics',
    description:
      'Ask general health questions, understand common symptoms, or clarify Medicare coverage guidance.',
    starterPrompts: [
      'What preventive health screenings are recommended annually?',
      'How do I understand standard blood pressure readings?',
      'What does preventive care cover under Medicare guidelines?',
    ],
    messages: [],
  },
  {
    id: 'recent-medication-info',
    title: 'Medication information',
    categoryId: 'medicine_info',
    description:
      'Ask about medicines, upload a prescription for OCR & validation, or search sample pharmacies.',
    starterPrompts: [
      'What is the difference between generic and brand-name medicines?',
      'What precautions should I check before taking antibiotics?',
      'How should common prescription tablets be stored safely?',
    ],
    messages: [],
  },
  {
    id: 'recent-healthcare-support',
    title: 'Healthcare support',
    categoryId: 'wellness',
    description:
      'Get guidance on understanding medical reports, care workflows, and wellness habits.',
    starterPrompts: [
      'How do I prepare questions before a doctor consultation?',
      'What information is usually shown on a lab blood report?',
      'How can I manage daily sleep and stress habits safely?',
    ],
    messages: [],
  },
  {
    id: 'recent-nutrition-questions',
    title: 'Nutrition questions',
    categoryId: 'nutrition',
    description:
      'Explore balanced nutrition information, hydration, and everyday dietary guidance.',
    starterPrompts: [
      'What makes a balanced meal for steady daily energy?',
      'How can I read nutrition labels for added sugars and sodium?',
      'What are good hydration habits throughout the day?',
    ],
    messages: [],
  },
];

const CATEGORY_TO_THREAD = {
  health_basics: {
    id: 'recent-general-health',
    description:
      'Understand core health topics, medical terms, and preventive guidance via the Med knowledge base.',
    starterPrompts: [
      'What preventive health screenings are recommended annually?',
      'How do I understand standard blood pressure readings?',
      'Explain common terms found in a routine health checkup.',
    ],
  },
  medicine_info: {
    id: 'recent-medication-info',
    description:
      'Ask informational medicine questions, run Prescription OCR, validate dosages, or search pharmacies.',
    starterPrompts: [
      'What is the difference between generic and brand-name medicines?',
      'What side effects and precautions should I review on a medicine label?',
      'Can I review medication interactions safely?',
    ],
  },
  nutrition: {
    id: 'recent-nutrition-questions',
    description:
      'Ask everyday nutrition questions about balanced diets, nutrients, and food labels.',
    starterPrompts: [
      'What makes a balanced meal for steady daily energy?',
      'How can I read nutrition labels for added sugars and sodium?',
      'Which everyday foods provide dietary fiber and protein?',
    ],
  },
  wellness: {
    id: 'recent-healthcare-support',
    description:
      'Explore preventive wellness, sleep hygiene, physical activity, and care preparation guidance.',
    starterPrompts: [
      'What are evidence-based habits for better sleep quality?',
      'How much moderate physical activity is generally recommended per week?',
      'How do I prepare for an annual preventive checkup?',
    ],
  },
};

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('juno_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [conversations, setConversations] = useState(() => {
    try {
      const saved = localStorage.getItem('juno_conversations');
      return saved ? JSON.parse(saved) : INITIAL_CONVERSATIONS;
    } catch {
      return INITIAL_CONVERSATIONS;
    }
  });
  const [activeConvId, setActiveConvId] = useState(() => {
    try {
      return localStorage.getItem('juno_active_conv_id') || null;
    } catch {
      return null;
    }
  });
  const [language, setLanguage] = useState('en');
  const [composerText, setComposerText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [uploadingLabel, setUploadingLabel] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [speakEnabled, setSpeakEnabled] = useState(false);
  const [backendStatus, setBackendStatus] = useState('checking');

  useEffect(() => {
    try {
      localStorage.setItem('juno_conversations', JSON.stringify(conversations));
    } catch {
      // ignore storage quota errors
    }
  }, [conversations]);

  useEffect(() => {
    try {
      if (activeConvId) {
        localStorage.setItem('juno_active_conv_id', activeConvId);
      }
    } catch {
      // ignore storage errors
    }
  }, [activeConvId]);
  const [modal, setModal] = useState(null);
  const [notifications, setNotifications] = useState([
    {
      id: 'welcome-safety',
      message:
        'Med provides informational healthcare support only. Always consult a qualified doctor or pharmacist for medical decisions.',
      time: nowTime(),
      read: false,
    },
  ]);

  const copy = getCopy(language);
  const activeConversation =
    conversations.find((c) => c.id === activeConvId) || null;

  const pushNotification = useCallback((message) => {
    setNotifications((prev) => [
      { id: makeId('notif'), message, time: nowTime(), read: false },
      ...prev,
    ]);
  }, []);

  const refreshBackendHealth = useCallback(async () => {
    setBackendStatus('checking');
    try {
      await checkHealth();
      setBackendStatus('online');
    } catch {
      setBackendStatus('offline');
    }
  }, []);

  useEffect(() => {
    refreshBackendHealth();
  }, [refreshBackendHealth]);

  function ensureActiveConversation(fallbackTitle = 'Healthcare conversation') {
    if (activeConvId) {
      const existing = conversations.find((c) => c.id === activeConvId);
      if (existing) return existing.id;
    }
    const newId = makeId('conv');
    const title =
      fallbackTitle.length > 36
        ? `${fallbackTitle.slice(0, 36).trim()}...`
        : fallbackTitle;
    const created = {
      id: newId,
      title,
      categoryId: null,
      description: '',
      starterPrompts: [],
      messages: [],
    };
    setConversations((prev) => [created, ...prev]);
    setActiveConvId(newId);
    return newId;
  }

  function appendMessage(convId, message) {
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === convId
          ? { ...conv, messages: [...conv.messages, message] }
          : conv
      )
    );
  }

  async function handleSendChat(rawText) {
    const queryText = rawText.trim();
    if (!queryText || isLoading) return;

    const convId = ensureActiveConversation(queryText);
    setComposerText('');

    appendMessage(convId, {
      id: makeId('msg'),
      role: 'user',
      text: queryText,
      time: nowTime(),
    });

    setIsLoading(true);
    try {
      const result = await sendChatQuery(queryText);
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        text: result.answer || 'No response text returned from backend.',
        sources: Array.isArray(result.sources) ? result.sources : [],
        time: nowTime(),
      });
    } catch (err) {
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        isError: true,
        retryQuery: queryText,
        text: err.message || 'Unable to fetch response from backend.',
        time: nowTime(),
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleUploadOcr(file) {
    if (isLoading) return;
    const convId = ensureActiveConversation(`Prescription OCR: ${file.name}`);
    appendMessage(convId, {
      id: makeId('msg'),
      role: 'user',
      text: `Uploaded document for OCR extraction: ${file.name}`,
      time: nowTime(),
    });

    setIsLoading(true);
    setUploadingLabel(`Extracting prescription details from ${file.name}...`);
    try {
      const data = await extractPrescriptionOcr(file);
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        text: `OCR extraction completed for ${file.name}. Review and edit the extracted fields below before validating.`,
        cardType: 'ocr',
        cardData: data,
        time: nowTime(),
      });
      pushNotification(`OCR extraction completed for ${file.name} (human review required).`);
    } catch (err) {
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        isError: true,
        text: err.message || 'Prescription OCR upload failed.',
        time: nowTime(),
      });
    } finally {
      setIsLoading(false);
      setUploadingLabel('');
    }
  }

  async function handleUploadIngest(file) {
    if (isLoading) return;
    const convId = ensureActiveConversation(`Knowledge ingest: ${file.name}`);
    appendMessage(convId, {
      id: makeId('msg'),
      role: 'user',
      text: `Uploaded knowledge document for RAG ingestion: ${file.name}`,
      time: nowTime(),
    });

    setIsLoading(true);
    setUploadingLabel(`Ingesting ${file.name} into Medicare knowledge base...`);
    try {
      const data = await ingestKnowledgeFile(file);
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        text: `Document "${data.filename || file.name}" ingested successfully (${data.chunks_ingested} chunks indexed). You can now ask questions about its contents.`,
        time: nowTime(),
      });
      pushNotification(`Ingested ${file.name} (${data.chunks_ingested} chunks).`);
    } catch (err) {
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        isError: true,
        text: err.message || 'Document ingestion failed.',
        time: nowTime(),
      });
    } finally {
      setIsLoading(false);
      setUploadingLabel('');
    }
  }

  async function handleValidatePrescription(payload) {
    if (isLoading) return;
    const convId = ensureActiveConversation('Prescription Validation');
    appendMessage(convId, {
      id: makeId('msg'),
      role: 'user',
      text: `Validate prescription (${payload.medicines.map((m) => m.name).join(', ')})`,
      time: nowTime(),
    });

    setIsLoading(true);
    try {
      const data = await validatePrescription(payload);
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        text: 'Prescription safety & dosage check completed. Please review warnings and consult a registered pharmacist.',
        cardType: 'validation',
        cardData: data,
        time: nowTime(),
      });
    } catch (err) {
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        isError: true,
        text: err.message || 'Prescription validation failed.',
        time: nowTime(),
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSearchPharmacies(payload) {
    if (isLoading) return;
    const convId = ensureActiveConversation('Pharmacy Discovery');
    appendMessage(convId, {
      id: makeId('msg'),
      role: 'user',
      text: `Search pharmacies for: ${payload.medicines.join(', ')}${
        payload.pincode ? ` (PIN ${payload.pincode})` : ''
      }`,
      time: nowTime(),
    });

    setIsLoading(true);
    try {
      const data = await searchPharmacies(payload);
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        text: `Found ${data.pharmacies?.length || 0} pharmacies in the sample inventory store.`,
        cardType: 'pharmacies',
        cardData: data,
        time: nowTime(),
      });
    } catch (err) {
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        isError: true,
        text: err.message || 'Pharmacy search failed.',
        time: nowTime(),
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handlePlaceOrder(payload) {
    if (isLoading) return;
    const convId = ensureActiveConversation('Medicine Order');
    appendMessage(convId, {
      id: makeId('msg'),
      role: 'user',
      text: payload.human_approved
        ? `Confirm and dispatch order at ${payload.pharmacy_name}`
        : `Create pending-approval order draft at ${payload.pharmacy_name}`,
      time: nowTime(),
    });

    setIsLoading(true);
    try {
      const data = await createOrder(payload);
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        text: data.message || `Order ${data.order_id} updated (${data.status}).`,
        cardType: 'order',
        cardData: data,
        time: nowTime(),
      });
      pushNotification(`Order ${data.order_id}: ${data.status}`);
    } catch (err) {
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        isError: true,
        text: err.message || 'Order request failed.',
        time: nowTime(),
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleLookupOrder(orderId) {
    if (isLoading) return;
    const convId = ensureActiveConversation(`Track ${orderId}`);
    appendMessage(convId, {
      id: makeId('msg'),
      role: 'user',
      text: `Check order status for ${orderId}`,
      time: nowTime(),
    });

    setIsLoading(true);
    try {
      const data = await getOrderStatus(orderId);
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        text: `Current status for ${data.order_id}: ${data.status}`,
        cardType: 'order',
        cardData: data,
        time: nowTime(),
      });
    } catch (err) {
      appendMessage(convId, {
        id: makeId('msg'),
        role: 'assistant',
        isError: true,
        text: err.message || 'Unable to look up order status.',
        time: nowTime(),
      });
    } finally {
      setIsLoading(false);
    }
  }

  function handleSelectCategory(categoryId) {
    const config = CATEGORY_TO_THREAD[categoryId];
    if (!config) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === config.id
          ? {
              ...c,
              categoryId,
              description: config.description,
              starterPrompts: config.starterPrompts,
            }
          : c
      )
    );
    setActiveConvId(config.id);
  }

  function handleNewConversation() {
    setActiveConvId(null);
    setComposerText('');
  }

  function handleLanguageChange(newLang) {
    setLanguage(newLang);
    if (newLang !== 'en') {
      pushNotification(getCopy(newLang).languageNotice);
    }
  }

  function handleResetSessionChats() {
    setConversations(INITIAL_CONVERSATIONS);
    setActiveConvId(null);
    setComposerText('');
  }

  const showChatThread =
    activeConversation &&
    (activeConversation.messages.length > 0 ||
      activeConversation.starterPrompts?.length > 0);

  if (!currentUser) {
    return <LoginPage onLogin={setCurrentUser} />;
  }

  return (
    <div className="med-shell">
      <Sidebar
        copy={copy}
        conversations={conversations}
        activeConvId={activeConvId}
        activeView={activeConvId === null ? 'med' : 'recent'}
        isOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        onSelectMed={() => setActiveConvId(null)}
        onNewConversation={handleNewConversation}
        onSelectConversation={(id) => setActiveConvId(id)}
        onRenameConversation={(id, title) =>
          setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)))
        }
        onTogglePinConversation={(id) =>
          setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)))
        }
        onDeleteConversation={(id) => {
          setConversations((prev) => prev.filter((c) => c.id !== id));
          if (activeConvId === id) setActiveConvId(null);
        }}
        onOpenAccount={() => setModal('account')}
        onOpenSettings={() => setModal('settings')}
      />

      <main className="med-main">
        <Header
          copy={copy}
          language={language}
          onChangeLanguage={handleLanguageChange}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onClearNotifications={() => setNotifications([])}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onOpenAccount={() => setModal('account')}
          onOpenSettings={() => setModal('settings')}
          onOpenToolsModal={(tab) => setModal({ type: 'tools', tab })}
          backendStatus={backendStatus}
        />

        <div className="med-workspace">
          <HealthcareIllustration />

          <div className="med-scroll-region">
            {showChatThread ? (
              <ChatMessages
                conversation={activeConversation}
                isLoading={isLoading}
                speakEnabled={speakEnabled}
                onSelectStarter={(prompt) => handleSendChat(prompt)}
                onRetryMessage={(retryText) => handleSendChat(retryText)}
                onOpenTool={(tab) => setModal({ type: 'tools', tab })}
                onValidatePrescription={handleValidatePrescription}
                onSearchPharmacies={handleSearchPharmacies}
                onPlaceOrder={handlePlaceOrder}
                onRefreshOrder={handleLookupOrder}
              />
            ) : (
              <WelcomeScreen
                copy={copy}
                onSelectCategory={handleSelectCategory}
              />
            )}
          </div>

          <Composer
            copy={copy}
            language={language}
            value={composerText}
            onChange={setComposerText}
            onSend={handleSendChat}
            onUploadOcr={handleUploadOcr}
            onUploadIngest={handleUploadIngest}
            disabled={isLoading}
            uploadingLabel={uploadingLabel}
          />
        </div>
      </main>

      {modal === 'account' && (
        <AccountModal
          backendStatus={backendStatus}
          onClose={() => setModal(null)}
          onOpenTools={(tab) => setModal({ type: 'tools', tab })}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          onClose={() => setModal(null)}
          language={language}
          onChangeLanguage={handleLanguageChange}
          speakEnabled={speakEnabled}
          onToggleSpeak={setSpeakEnabled}
          backendStatus={backendStatus}
          onRefreshHealth={refreshBackendHealth}
          onClearChats={handleResetSessionChats}
        />
      )}

      {modal?.type === 'tools' && (
        <HealthcareToolsModal
          initialTab={modal.tab}
          onClose={() => setModal(null)}
          onRunOcr={handleUploadOcr}
          onRunIngest={handleUploadIngest}
          onSearchPharmacies={handleSearchPharmacies}
          onLookupOrder={handleLookupOrder}
          busy={isLoading}
        />
      )}
    </div>
  );
}
