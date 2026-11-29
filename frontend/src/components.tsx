import { useEffect, useId, useRef, useState } from 'react';
import type { Html5Qrcode, Html5QrcodeScanner } from 'html5-qrcode';
import { AlertCircle, Check, ExternalLink, LoaderCircle, QrCode, ShieldAlert } from 'lucide-react';
import type { Citation, ChatAnswer } from './api';
import { api } from './api';

export function LoadingIndicator({ label = 'Loading…' }: { label?: string }) {
  return <div className="loading-state"><LoaderCircle className="spin" size={19} aria-hidden="true" /><span>{label}</span></div>;
}

export function EmptyState({ icon, title, detail, action }: { icon?: React.ReactNode; title: string; detail: string; action?: React.ReactNode }) {
  return <div className="empty-state">{icon && <div className="empty-icon">{icon}</div>}<h3>{title}</h3><p>{detail}</p>{action}</div>;
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="error-state" role="alert"><AlertCircle size={18} /><span>{message}</span>{retry && <button className="text-button" onClick={retry}>Try again</button>}</div>;
}

export function RiskBadge({ level }: { level: string }) {
  const normalized = (level || '').toLowerCase();
  let tone = 'neutral';
  if (
    normalized.includes('contraindicated') ||
    normalized.includes('major') ||
    normalized.includes('critical') ||
    normalized.includes('high')
  ) {
    tone = 'danger'; // Red
  } else if (normalized.includes('moderate')) {
    tone = 'warning'; // Orange
  } else if (normalized.includes('minor') || normalized.includes('low')) {
    tone = 'caution'; // Yellow
  } else if (
    normalized.includes('no known') ||
    normalized.includes('safe') ||
    normalized.includes('clear') ||
    normalized.includes('insignificant') ||
    normalized.includes('verified records')
  ) {
    tone = 'safe'; // Green
  } else if (
    normalized.includes('insufficient') ||
    normalized.includes('unknown') ||
    normalized.includes('unspecified')
  ) {
    tone = 'insufficient'; // Gray
  }
  return <span className={`risk-badge risk-badge-${tone} ${tone}`}><i />{level}</span>;
}

export function SourceCitationCard({ source, index }: { source: Citation; index?: number }) {
  return <article className="source-card">
    <div className="source-mark">{index ?? <ExternalLink size={15} />}</div>
    <div className="source-copy"><a href={source.url} target="_blank" rel="noreferrer">{source.title}<ExternalLink size={13} /></a>
      <p>{source.authority}</p><span>Page {source.page} <b>·</b> {source.published}</span></div>
  </article>;
}

export function ChatMessage({ item }: { item: { role: 'user' | 'assistant'; text: string; data?: ChatAnswer; loading?: boolean } }) {
  return <div className={`chat-row ${item.role}`}>
    {item.role === 'assistant' && <div className="assistant-avatar"><ShieldAlert size={17} /></div>}
    <div className="chat-bubble">
      {item.loading ? <div className="typing"><span /><span /><span /><em>Searching official medical sources</em></div> : <p dir="auto">{item.text}</p>}
      {item.data?.sources?.length ? <div className="message-sources"><div className="source-label">Sources</div>{item.data.sources.map((source, index) => <SourceCitationCard key={`${source.url}-${source.page}-${index}`} source={source} index={index + 1} />)}</div> : null}
      {item.data && <small className="message-disclaimer">{item.data.disclaimer}</small>}
    </div>
  </div>;
}

export function MedicalChat({ compact = false }: { compact?: boolean }) {
  const [history, setHistory] = useState<{ role: 'user' | 'assistant'; text: string; data?: ChatAnswer; loading?: boolean }[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const suggestions = ['What precautions are documented for my medication?', 'What side effects are listed in your sources?', 'Can certain foods affect a medicine?', 'What should I know before using a medicine?'];

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [history]);

  async function send(value = question) {
    const text = value.trim();
    if (!text || busy) return;
    setQuestion(''); setError(''); setBusy(true);
    setHistory((items) => [...items, { role: 'user', text }, { role: 'assistant', text: '', loading: true }]);
    try {
      const data = await api<ChatAnswer>('/api/medical-chat', { method: 'POST', body: JSON.stringify({ question: text }) });
      setHistory((items) => [...items.slice(0, -1), { role: 'assistant', text: data.answer, data }]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The assistant is temporarily unavailable.';
      setHistory((items) => [...items.slice(0, -1), { role: 'assistant', text: message }]);
      setError(message);
    } finally { setBusy(false); }
  }

  return <section className={`assistant-panel ${compact ? 'compact' : ''}`}>
    <div className="assistant-heading"><div className="assistant-heading-icon"><ShieldAlert size={20} /></div><div><h2>ph.Aegis Medical Assistant</h2><p>Trusted medical knowledge, powered by AI</p></div><span className="online-pill"><i />Source grounded</span></div>
    <div className="chat-transcript" ref={scrollRef} aria-live="polite">
      {!history.length && <div className="chat-welcome"><div className="welcome-orb"><ShieldAlert size={28} /></div><h3>How can I help you understand your health information?</h3><p>Answers are generated only when the official source library provides relevant evidence.</p><div className="suggestion-list">{suggestions.slice(0, compact ? 2 : 4).map((item) => <button key={item} onClick={() => void send(item)}>{item}</button>)}</div></div>}
      {history.map((item, index) => <ChatMessage key={`${index}-${item.role}`} item={item} />)}
    </div>
    {error && <div className="chat-inline-error"><AlertCircle size={15} />{error}</div>}
    <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void send(); }}>
      <textarea value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder="Ask about medicine safety or general health information…" maxLength={2000} rows={2} aria-label="Your question" />
      <button className="button-primary send-button" disabled={!question.trim() || busy} aria-label="Send question">{busy ? <LoaderCircle className="spin" size={18} /> : <span>Send</span>}</button>
      <small>For emergencies, seek immediate professional medical assistance.</small>
    </form>
  </section>;
}

export function QrScanner({ onFound }: { onFound: (value: string) => void }) {
  const id = useId().replace(/:/g, '');
  const scannerId = `qr-reader-${id}`;
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');
  const scanner = useRef<Html5QrcodeScanner | null>(null);
  const fileScanner = useRef<Html5Qrcode | null>(null);
  useEffect(() => () => { void scanner.current?.clear().catch(() => undefined); void Promise.resolve(fileScanner.current?.clear()).catch(() => undefined); }, []);
  function start() {
    setError(''); setActive(true);
    window.setTimeout(async () => {
      if (scanner.current) return;
      try {
        const { Html5QrcodeScanner } = await import('html5-qrcode');
        const instance = new Html5QrcodeScanner(scannerId, { fps: 8, qrbox: { width: 220, height: 220 }, aspectRatio: 1 }, false);
        instance.render((decoded) => { onFound(decoded); void instance.clear().catch(() => undefined); scanner.current = null; setActive(false); }, () => undefined);
        scanner.current = instance;
      } catch { setError('Camera scanning is unavailable in this browser. Enter the medicine QR value manually.'); setActive(false); }
    }, 50);
  }
  async function stop() { await scanner.current?.clear().catch(() => undefined); scanner.current = null; setActive(false); }
  function scanImage(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024 || !file.type.startsWith('image/')) { setError('Choose an image file under 5 MB.'); return; }
    setError(''); setActive(true);
    window.setTimeout(async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        const instance = new Html5Qrcode(scannerId);
        fileScanner.current = instance;
        const decoded = await instance.scanFile(file, true);
        onFound(decoded);
        await instance.clear();
      } catch { setError('No readable QR code was found in that image. Enter the medicine code manually.'); }
      finally { fileScanner.current = null; setActive(false); }
    }, 80);
  }
  return <div className="qr-panel">
    <div className="qr-intro"><div className="feature-icon blue"><QrCode size={19} /></div><div><h3>Scan a medicine QR code</h3><p>Use your camera or enter a catalog ID manually.</p></div></div>
    <div className="qr-actions"><button className="button-secondary" onClick={active ? () => void stop() : start}>{active ? 'Stop camera' : 'Open camera scanner'}</button><label className="button-secondary qr-image-upload">Upload QR image<input type="file" accept="image/*" onChange={(event) => scanImage(event.currentTarget.files?.[0])} /></label></div>
    {active && <div id={scannerId} className="qr-reader" />}
    {error && <ErrorState message={error} />}
  </div>;
}

export function InlineSuccess({ children }: { children: React.ReactNode }) {
  return <div className="inline-success"><Check size={16} />{children}</div>;
}
