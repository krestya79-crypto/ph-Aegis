import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity, AlertCircle, AlertOctagon, AlertTriangle, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck,
  BookOpen, BrainCircuit, BriefcaseMedical, Check, CheckCircle2, ChevronDown, ChevronRight,
  ChevronUp, CircleHelp, ClipboardCheck, ClipboardList, Clock3, CreditCard, Database, Download,
  ExternalLink, FileText, HeartPulse, Info, Languages, LayoutDashboard, Menu, MessageCircle,
  Pill, Plus, Printer, QrCode, Receipt, RefreshCw, Search, Shield, ShieldAlert, ShieldCheck, Sparkles,
  Stethoscope, UserRound, Users, Utensils, X,
} from 'lucide-react';
import type {
  AnalysisResult, DrugRecord, InteractionDetails, MedicalDocument, MedicationResearch,
  PatientRiskAssessment, SubscriptionPlan, SubscriptionTransaction, UserSubscription,
} from './api';
import { api, splitList } from './api';
import { EmptyState, ErrorState, LoadingIndicator, MedicalChat, QrScanner, RiskBadge } from './components';

type Language = 'en' | 'ar';
type Section = 'overview' | 'assessment' | 'medications' | 'interactions' | 'scanner' | 'reports' | 'knowledge' | 'review' | 'subscription';
type DrugMap = Record<string, DrugRecord>;

const english = {
  home: 'Home', features: 'Features', technology: 'AI Technology', safety: 'Medical Safety', about: 'About',
  heroTitle: <>Intelligent healthcare.<br /><em>Safer decisions.</em></>,
  heroBody: 'Empowering healthcare professionals and individuals with medication safety, intelligent clinical insights, and trusted medical knowledge.',
  explore: 'Explore the platform', discover: 'Discover AI technology',
  experience: 'Healthcare that meets you where you are', experienceBody: 'Choose a focused experience built around your role.',
  professional: 'Doctors & pharmacists', professionalBody: 'Clinical intelligence for safer medication reviews and patient assessments.',
  general: 'Individuals & families', generalBody: 'Understand medicines and ask questions grounded in Egyptian medical references.',
  enterProfessional: 'Enter professional workspace', exploreHealth: 'Explore health assistant',
};
const arabic = {
  home: 'الرئيسية', features: 'المزايا', technology: 'تقنيات الذكاء الاصطناعي', safety: 'السلامة الطبية', about: 'عن المنصة',
  heroTitle: <>رعاية صحية أكثر ذكاءً.<br /><em>وقرارات أكثر أماناً.</em></>,
  heroBody: 'نساعد الأطباء والصيادلة والأفراد على فهم سلامة الأدوية والوصول إلى معلومات طبية موثوقة.',
  explore: 'استكشف المنصة', discover: 'اكتشف تقنيات الذكاء الاصطناعي',
  experience: 'رعاية صحية تناسب احتياجاتك', experienceBody: 'اختر تجربة مصممة وفقاً لدورك واحتياجاتك.',
  professional: 'الأطباء والصيادلة', professionalBody: 'أدوات سريرية لمراجعة الأدوية وتقييم المرضى بأمان.',
  general: 'الأفراد والعائلات', generalBody: 'افهم الأدوية واسأل أسئلة تستند إلى مراجع طبية مصرية.',
  enterProfessional: 'دخول مساحة الممارسين', exploreHealth: 'استكشف المساعد الصحي',
};

const navigation: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'assessment', label: 'Patient assessment', icon: ClipboardCheck },
  { id: 'medications', label: 'Medication management', icon: Pill },
  { id: 'interactions', label: 'Drug interactions', icon: Activity },
  { id: 'scanner', label: 'QR scanner', icon: QrCode },
  { id: 'reports', label: 'Clinical reports', icon: FileText },
  { id: 'knowledge', label: 'Medical knowledge', icon: BookOpen },
  { id: 'review', label: 'Medication review queue', icon: ClipboardList },
  { id: 'subscription', label: 'Subscription & Quota', icon: CreditCard },
];

function Brand({ light = false }: { light?: boolean }) {
  return <Link to="/" className={`brand ${light ? 'brand-light' : ''}`} aria-label="ph.Aegis home">
    <span className="brand-mark"><Shield size={23} strokeWidth={2.2} /><Plus size={12} className="brand-cross" strokeWidth={3} /></span>
    <span className="brand-word">ph<span>.</span>Aegis<small>CLINICAL INTELLIGENCE</small></span>
  </Link>;
}

function LanguageSwitch({ language, setLanguage, dark = false }: { language: Language; setLanguage: (value: Language) => void; dark?: boolean }) {
  return <button className={`language-switch ${dark ? 'on-dark' : ''}`} onClick={() => setLanguage(language === 'en' ? 'ar' : 'en')} aria-label={language === 'en' ? 'Switch to Arabic' : 'Switch to English'}><Languages size={16} /><span>{language === 'en' ? 'EN' : 'عربي'}</span><ChevronDown size={13} /></button>;
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem('phaegis-language') as Language) || 'en');
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('phaegis-language', language);
  }, [language]);
  return <Routes>
    <Route path="/" element={<Landing language={language} setLanguage={setLanguage} />} />
    <Route path="/professionals" element={<Professionals language={language} setLanguage={setLanguage} />} />
    <Route path="/general" element={<GeneralUsers language={language} setLanguage={setLanguage} />} />
    <Route path="/pricing" element={<PricingPage language={language} setLanguage={setLanguage} />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

function Landing({ language, setLanguage }: { language: Language; setLanguage: (v: Language) => void }) {
  const t = language === 'ar' ? arabic : english;
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const reveal = reduce ? {} : { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.2 }, transition: { duration: 0.6 } };
  return <div className="landing-page">
    <header className="site-nav"><div className="nav-inner"><Brand /><nav className="main-links"><a href="#home">{t.home}</a><a href="#features">{t.features}</a><a href="#technology">{t.technology}</a><a href="#safety">{t.safety}</a><Link to="/pricing">{language === 'ar' ? 'الأسعار والاشتراكات' : 'Pricing & Plans'}</Link><a href="#about">{t.about}</a></nav><div className="nav-actions"><LanguageSwitch language={language} setLanguage={setLanguage} /><button className="button-primary nav-cta" onClick={() => navigate('/professionals')}>Get started <ArrowRight size={15} /></button><button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>{mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}</button></div></div>
    {mobileMenuOpen && (
      <div className="mobile-nav-drawer">
        <a href="#home" onClick={() => setMobileMenuOpen(false)}>{t.home}</a>
        <a href="#features" onClick={() => setMobileMenuOpen(false)}>{t.features}</a>
        <a href="#technology" onClick={() => setMobileMenuOpen(false)}>{t.technology}</a>
        <a href="#safety" onClick={() => setMobileMenuOpen(false)}>{t.safety}</a>
        <Link to="/pricing" onClick={() => setMobileMenuOpen(false)}>{language === 'ar' ? 'الأسعار والاشتراكات' : 'Pricing & Plans'}</Link>
        <a href="#about" onClick={() => setMobileMenuOpen(false)}>{t.about}</a>
        <button className="button-primary" style={{ width: '100%', marginTop: '8px' }} onClick={() => { setMobileMenuOpen(false); navigate('/professionals'); }}>
          Get started <ArrowRight size={15} />
        </button>
      </div>
    )}
    </header>
    <main>
      <section className="landing-hero" id="home"><div className="hero-inner">
        <motion.div className="hero-copy" {...reveal}>
          <div className="eyebrow"><span className="eyebrow-dot" />AI-powered clinical decision support</div>
          <h1>{t.heroTitle}</h1><p className="hero-description">{t.heroBody}</p>
          <div className="hero-actions"><button className="button-primary button-large" onClick={() => document.querySelector('#portals')?.scrollIntoView({ behavior: 'smooth' })}>{t.explore}<ArrowRight size={17} /></button><a className="button-link" href="#technology">{t.discover}<ArrowUpRight size={16} /></a></div>
          <div className="hero-trust"><div className="trust-icon"><ShieldCheck size={17} /></div><div><strong>Built around safer decisions</strong><span>Clinical tools with transparent limitations</span></div><div className="trust-divider" /><div className="trust-agencies"><span>MOHP</span><span>EDA</span></div></div>
        </motion.div>
        <motion.div className="hero-visual" initial={reduce ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }}>
          <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" /><div className="visual-grid" />
          <div className="visual-main-card"><div className="visual-kicker"><span className="pulse-dot" />PHARMACEUTICAL SAFETY</div><div className="shield-art"><div className="shield-glow" /><div className="shield-shape"><ShieldCheck size={88} strokeWidth={1.1} /><Plus size={26} className="shield-plus" /></div><div className="shield-ring" /></div><div className="visual-caption"><span>Clinical intelligence</span><span className="caption-status"><Check size={13} /> Evidence-aware</span></div></div>
          <div className="float-card float-card-top"><span className="float-icon"><Pill size={17} /></span><span><strong>Medication review</strong><small>Interaction screening</small></span><ArrowUpRight size={15} /></div>
          <div className="float-card float-card-bottom"><span className="float-icon green"><BookOpen size={17} /></span><span><strong>Trusted knowledge</strong><small>Official-source answers</small></span><span className="float-live">LIVE</span></div>
          <div className="molecule molecule-a" /><div className="molecule molecule-b" /><div className="molecule molecule-c" />
        </motion.div>
      </div><div className="hero-bottom-line"><span>DESIGNED FOR CLINICAL CONFIDENCE</span><div /><span>CAIRO • EGYPT</span></div></section>

      <section className="portal-section section-pad" id="portals"><div className="section-shell"><motion.div className="section-heading centered" {...reveal}><span className="section-kicker">TWO PURPOSE-BUILT WORKSPACES</span><h2>{t.experience}</h2><p>{t.experienceBody}</p></motion.div>
        <div className="portal-grid">
          <motion.article className="portal-card pro-card" {...reveal} whileHover={reduce ? undefined : { y: -5 }}><div className="portal-card-top"><div className="portal-icon"><Stethoscope size={23} /></div><span className="portal-index">01 / PROFESSIONAL</span></div><h3>{t.professional}</h3><p>{t.professionalBody}</p><div className="portal-feature-grid"><span><Users size={15} />Patient assessment</span><span><Activity size={15} />Interaction detection</span><span><ClipboardList size={15} />Clinical reports</span><span><QrCode size={15} />QR medicine lookup</span></div><button className="portal-link" onClick={() => navigate('/professionals')}>{t.enterProfessional}<ArrowRight size={16} /></button><div className="portal-decoration"><ShieldCheck size={118} strokeWidth={0.7} /></div></motion.article>
          <motion.article className="portal-card user-card" {...reveal} whileHover={reduce ? undefined : { y: -5 }}><div className="portal-card-top"><div className="portal-icon mint"><HeartPulse size={23} /></div><span className="portal-index">02 / PERSONAL HEALTH</span></div><h3>{t.general}</h3><p>{t.generalBody}</p><div className="portal-feature-grid"><span><Search size={15} />Medication information</span><span><Shield size={15} />Drug safety awareness</span><span><MessageCircle size={15} />Medical AI assistant</span><span><BookOpen size={15} />Egyptian references</span></div><button className="portal-link mint-link" onClick={() => navigate('/general')}>{t.exploreHealth}<ArrowRight size={16} /></button><div className="portal-decoration user-decoration"><HeartPulse size={118} strokeWidth={0.7} /></div></motion.article>
        </div>
      </div></section>

      <section className="feature-band section-pad" id="features"><div className="section-shell"><div className="feature-band-head"><div><span className="section-kicker">A CONNECTED CARE TOOLKIT</span><h2>Useful intelligence.<br /><em>Thoughtfully applied.</em></h2></div><p>One platform for structured medication review and source-grounded health information. Each tool connects to the ph.Aegis clinical backend.</p></div><div className="feature-row"><Feature icon={Pill} number="01" title="Medication safety" body="Review selected medicines against the current local interaction dataset." /><Feature icon={BrainCircuit} number="02" title="Clinical intelligence" body="Combine structured interaction evidence with a local language model report." /><Feature icon={BookOpen} number="03" title="Source-grounded answers" body="Ask questions answered from the ingested MOHP and EDA publications." /><Feature icon={QrCode} number="04" title="QR medicine lookup" body="Scan or enter a catalog code to view locally available medicine details." /></div></div></section>

      <section className="technology-section section-pad" id="technology"><div className="section-shell technology-grid"><div className="technology-copy"><span className="section-kicker">AI WITH A CLEAR ROLE</span><h2>Intelligence that supports the people who care.</h2><p>ph.Aegis connects structured medication checks, local machine learning, and a source-grounded assistant. Each part has a defined job, and the clinical team stays in control.</p><div className="tech-points"><div><span><Database size={16} /></span><div><strong>Structured local references</strong><small>Medication interactions and QR records are loaded from the project datasets.</small></div></div><div><span><BrainCircuit size={16} /></span><div><strong>Local model integration</strong><small>Qwen through Ollama supports clinical report drafting and RAG answers.</small></div></div><div><span><BookOpen size={16} /></span><div><strong>Traceable knowledge</strong><small>Medical assistant responses show the retrieved document and page.</small></div></div></div></div><div className="architecture-card"><div className="architecture-head"><span className="architecture-live"><i />LOCAL PIPELINE</span><span>01 — 04</span></div><div className="pipeline-steps"><PipelineStep n="01" title="Clinical input" sub="Patient & medicines" /><div className="pipeline-line" /><PipelineStep n="02" title="Evidence checks" sub="Structured reference data" /><div className="pipeline-line" /><PipelineStep n="03" title="Local inference" sub="Qwen / ML model" /><div className="pipeline-line" /><PipelineStep n="04" title="Human review" sub="Clinician remains in control" /></div><div className="architecture-foot"><ShieldCheck size={17} /><span>Clinical decision support • Not autonomous prescribing</span></div></div></div></section>

      <section className="safety-section section-pad" id="safety"><div className="section-shell safety-inner"><div className="safety-icon"><ShieldAlert size={29} /></div><div><span className="section-kicker">SAFETY IS PART OF THE PRODUCT</span><h2>Built to inform. Designed to defer.</h2><p>ph.Aegis is a clinical decision-support system. It does not replace professional medical diagnosis, treatment, or advice. Medication changes and prescribing decisions belong with a licensed professional.</p></div><a href="#about" className="safety-more">Our approach <ArrowRight size={16} /></a></div></section>
    </main>
    <footer className="site-footer" id="about"><div className="section-shell footer-inner"><div><Brand light /><p>AI-powered clinical decision support, designed in Egypt.</p></div><div className="footer-links"><a href="#features">Features</a><a href="#technology">AI technology</a><a href="#safety">Medical safety</a><button onClick={() => navigate('/general')}>Health assistant</button></div><small>© {new Date().getFullYear()} ph.Aegis • Developed by Ahmed Waleed Gad</small></div></footer>
  </div>;
}

function Feature({ icon: Icon, number, title, body }: { icon: typeof Pill; number: string; title: string; body: string }) { return <article className="feature-item"><span className="feature-number">{number}</span><div className="feature-icon"><Icon size={21} /></div><h3>{title}</h3><p>{body}</p></article>; }
function PipelineStep({ n, title, sub }: { n: string; title: string; sub: string }) { return <div className="pipeline-step"><span>{n}</span><div><strong>{title}</strong><small>{sub}</small></div><Check size={15} /></div>; }

function PortalHeader({ title, language, setLanguage, back = true }: { title: string; language: Language; setLanguage: (v: Language) => void; back?: boolean }) {
  return <header className="portal-topbar"><Brand /><div className="portal-top-title"><span className="topbar-dot" />{title}</div><div className="portal-top-actions"><span className="secure-label"><ShieldCheck size={15} />Secure workspace</span><LanguageSwitch language={language} setLanguage={setLanguage} />{back && <Link to="/" className="back-home"><ArrowLeft size={15} />Home</Link>}</div></header>;
}

type DataState = { drugs: DrugMap; ml: Record<string, unknown> | null; rag: Record<string, unknown> | null; docs: MedicalDocument[]; loading: boolean; error: string };
function usePlatformData(): DataState & { refresh: () => void } {
  const [state, setState] = useState<DataState>({ drugs: {}, ml: null, rag: null, docs: [], loading: true, error: '' });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      api<DrugMap>('/api/drugs'), api<Record<string, unknown>>('/api/ml-status'),
      api<Record<string, unknown>>('/api/medical-chat/status'), api<{ documents: MedicalDocument[] }>('/api/medical-documents'),
    ]).then((results) => {
      if (!alive) return;
      const failures = results.filter((item) => item.status === 'rejected');
      setState({
        drugs: results[0].status === 'fulfilled' ? results[0].value : {},
        ml: results[1].status === 'fulfilled' ? results[1].value : null,
        rag: results[2].status === 'fulfilled' ? results[2].value : null,
        docs: results[3].status === 'fulfilled' ? results[3].value.documents : [],
        loading: false, error: failures.length === results.length ? 'The clinical services could not be reached.' : '',
      });
    });
    return () => { alive = false; };
  }, [reload]);
  return { ...state, refresh: () => setReload((n) => n + 1) };
}

function Professionals({ language, setLanguage }: { language: Language; setLanguage: (v: Language) => void }) {
  const [section, setSection] = useState<Section>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const data = usePlatformData();
  const [patientId, setPatientId] = useState(''); const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState(''); const [weight, setWeight] = useState(''); const [gender, setGender] = useState('');
  const [conditions, setConditions] = useState(''); const [history, setHistory] = useState(''); const [allergies, setAllergies] = useState('');
  const [medications, setMedications] = useState<string[]>([]); const [medSearch, setMedSearch] = useState('');
  const [kidneyFunction, setKidneyFunction] = useState('');
  const [liverFunction, setLiverFunction] = useState('');
  const [pregnancyStatus, setPregnancyStatus] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [subLoading, setSubLoading] = useState(false);

  const refreshSubscription = () => {
    setSubLoading(true);
    api<UserSubscription>('/api/subscription/current', {
      headers: {
        'X-User-Id': patientId || 'pharmacist_user',
        'X-Account-Category': 'pharmacist',
      },
    })
      .then((data) => setSubscription(data))
      .catch(() => {})
      .finally(() => setSubLoading(false));
  };

  useEffect(() => {
    refreshSubscription();
  }, [patientId]);

  const drugNames = useMemo(() => Object.keys(data.drugs).sort((a, b) => a.localeCompare(b)), [data.drugs]);
  const filteredMeds = drugNames.filter((name) => name.toLowerCase().includes(medSearch.toLowerCase()) && !medications.includes(name)).slice(0, 8);
  const chooseSection = (id: Section) => { setSection(id); setMobileOpen(false); };

  async function runAnalysis(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setAnalysis(null);
    try {
      const result = await api<AnalysisResult>('/api/analyze', {
        method: 'POST',
        headers: {
          'X-User-Id': patientId || 'pharmacist_user',
          'X-Account-Category': 'pharmacist',
        },
        body: JSON.stringify({
          patient_id: patientId, patient_name: patientName, age: Number(age), weight: Number(weight), gender,
          medical_conditions: splitList(conditions), medical_history: history, allergies: splitList(allergies),
          kidney_function: kidneyFunction, liver_function: liverFunction, pregnancy_status: pregnancyStatus,
          medications,
        }),
      });
      setAnalysis(result); setSection('interactions');
      refreshSubscription();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clinical analysis failed.');
      refreshSubscription();
    } finally {
      setBusy(false);
    }
  }

  async function startMedicationResearch(identifier: string) {
    setBusy(true); setError('');
    try {
      const result = await api<{ status: string; id?: number; message: string }>('/api/medication-research', { method: 'POST', body: JSON.stringify({ identifier, name: identifier }) });
      setError(result.message);
      if (result.status === 'pending_review') chooseSection('review');
    } catch (err) { setError(err instanceof Error ? err.message : 'Medication research request failed.'); }
    finally { setBusy(false); }
  }

  function exportReport() {
    if (!analysis) return;
    const text = `${analysis.app_name} Clinical Report\nPatient: ${analysis.patient_name} (${analysis.patient_id})\nGenerated: ${analysis.generated_at}\n\n${analysis.report}\n`;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' }); const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `phaegis-report-${analysis.patient_id || 'clinical'}.txt`; anchor.click(); URL.revokeObjectURL(url);
  }

  return <div className="professional-app">
    <PortalHeader title="Clinical workspace" language={language} setLanguage={setLanguage} />
    <div className="professional-layout">
      <aside className={`professional-sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-profile"><div className="profile-avatar"><BriefcaseMedical size={19} /></div><div><strong>Clinical workspace</strong><span>Local decision support</span></div><button className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={18} /></button></div>
        <div className="sidebar-label">WORKSPACE</div><nav className="sidebar-nav">{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={section === id ? 'active' : ''} onClick={() => chooseSection(id)}><Icon size={18} /><span>{label}</span>{section === id && <ChevronRight className="nav-chevron" size={15} />}</button>)}</nav>
        <div className="sidebar-bottom">
          <div className="sidebar-subscription-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <small><strong>{subscription?.plan_name || 'Pharmacist Free'}</strong></small>
              <span className="sidebar-quota-mini">{subscription ? `${subscription.remaining_quota} left` : '2 left'}</span>
            </div>
            <div className="usage-progress-track" style={{ height: '5px', margin: '6px 0', borderRadius: '3px', background: 'rgba(255,255,255,0.1)' }}>
              <div className={`usage-progress-fill ${subscription?.is_quota_exceeded ? 'progress-danger' : (subscription?.percent_used || 0) > 70 ? 'progress-warn' : 'progress-safe'}`} style={{ width: `${Math.min(100, Math.max(3, subscription?.percent_used || 0))}%`, height: '100%', borderRadius: '3px' }} />
            </div>
            <button type="button" className="text-button" style={{ fontSize: '11px', padding: 0, color: 'var(--color-primary-light, #38bdf8)' }} onClick={() => chooseSection('subscription')}>Manage quota & plans →</button>
          </div>
          <div className="sidebar-help"><div><ShieldCheck size={17} /></div><strong>Review with care</strong><p>Decision support only. Clinical judgment remains with the care team.</p></div>
          <button className="sidebar-user" onClick={() => navigate('/general')}><span className="user-avatar"><UserRound size={17} /></span><span><strong>Switch workspace</strong><small>Open personal health</small></span><ArrowUpRight size={15} /></button>
        </div>
      </aside>
      {mobileOpen && <button className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <main className="professional-main"><div className="workspace-heading"><button className="icon-button mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={20} /></button><div><span className="breadcrumb">ph.Aegis <ChevronRight size={12} /> Clinical workspace</span><h1>{navigation.find((item) => item.id === section)?.label}</h1><p>{sectionDescription(section)}</p></div><div className="workspace-heading-end"><span className="data-status"><i />{data.error ? 'Service connection issue' : 'Local services connected'}</span><button className="icon-button" onClick={data.refresh} aria-label="Refresh service data"><Activity size={18} /></button></div></div>
        {data.error && <ErrorState message={data.error} retry={data.refresh} />}
        {section === 'overview' && <ProfessionalOverview data={data} setSection={chooseSection} subscription={subscription} subLoading={subLoading} refreshSubscription={refreshSubscription} language={language} />}
        {section === 'assessment' && <PatientAssessment patientId={patientId} setPatientId={setPatientId} patientName={patientName} setPatientName={setPatientName} age={age} setAge={setAge} weight={weight} setWeight={setWeight} gender={gender} setGender={setGender} conditions={conditions} setConditions={setConditions} history={history} setHistory={setHistory} allergies={allergies} setAllergies={setAllergies} kidneyFunction={kidneyFunction} setKidneyFunction={setKidneyFunction} liverFunction={liverFunction} setLiverFunction={setLiverFunction} pregnancyStatus={pregnancyStatus} setPregnancyStatus={setPregnancyStatus} medications={medications} setMedications={setMedications} medSearch={medSearch} setMedSearch={setMedSearch} filteredMeds={filteredMeds} busy={busy} error={error} onSubmit={runAnalysis} subscription={subscription} onUpgrade={() => chooseSection('subscription')} />}
        {section === 'medications' && <MedicationManagement data={data} medications={medications} setMedications={setMedications} onAssess={() => chooseSection('assessment')} />}
        {section === 'interactions' && <InteractionWorkspace result={analysis} onStart={() => chooseSection('assessment')} allDrugs={data.drugs} onUpdateAnalysis={(res) => setAnalysis(res)} />}
        {section === 'scanner' && <ScannerWorkspace drugs={data.drugs} onUnknown={(code) => void startMedicationResearch(code)} />}
        {section === 'reports' && <ClinicalReports result={analysis} onExport={exportReport} />}
        {section === 'knowledge' && <KnowledgeWorkspace docs={data.docs} loading={data.loading} />}
        {section === 'review' && <MedicationReviewQueue />}
        {section === 'subscription' && <SubscriptionWorkspace subscription={subscription} loading={subLoading} refreshSubscription={refreshSubscription} onNavigateToPricing={() => navigate('/pricing')} language={language} />}
        <footer className="workspace-footer"><span>ph.Aegis clinical decision support</span><span>Not a replacement for licensed clinical judgment</span></footer>
      </main>
    </div>
  </div>;
}

function sectionDescription(section: Section) {
  const descriptions: Record<Section, string> = {
    overview: 'A clear view of the local clinical tools and reference data available in this workspace.',
    assessment: 'Capture patient context and submit a medication review to the clinical analysis service.',
    medications: 'Search the local medication reference and build a regimen for assessment.',
    interactions: 'Review verified pairwise matches from the local structured dataset.',
    scanner: 'Look up a medicine using its catalog QR code or ID.',
    reports: 'Reports generated during this browser session. Patient assessments are not stored by this app.',
    knowledge: 'Official publications currently available to the source-grounded medical assistant.',
    review: 'Unknown medication submissions remain pending until reviewed by a professional.',
    subscription: 'Monitor your monthly clinical analysis usage quota, view your billing cycle, and upgrade plans.',
  };
  return descriptions[section];
}

function ProfessionalOverview({ data, setSection, subscription, subLoading, refreshSubscription, language }: { data: DataState; setSection: (s: Section) => void; subscription?: UserSubscription | null; subLoading?: boolean; refreshSubscription?: () => void; language?: Language }) {
  const officialDocs = data.docs.filter((doc) => doc.ingestion_status === 'ingested');
  return <div className="workspace-content">
    <section className="welcome-banner"><div><span className="section-kicker">CLINICAL DECISION SUPPORT</span><h2>Welcome to your review workspace</h2><p>Start an assessment to check selected medicines against local structured interaction data and generate a clinical report.</p><button className="button-primary" onClick={() => setSection('assessment')}>Start patient assessment <ArrowRight size={16} /></button></div><div className="welcome-banner-art"><div className="banner-circle"><ShieldCheck size={48} /></div><span className="banner-orbit orbit-a" /><span className="banner-orbit orbit-b" /></div></section>
    <SubscriptionUsageDashboard
      subscription={subscription || null}
      loading={subLoading}
      compact={true}
      onUpgrade={() => setSection('subscription')}
      onResetUsage={async () => {
        try {
          await api('/api/subscription/reset-usage', {
            method: 'POST',
            headers: { 'X-User-Id': subscription?.user_id || 'pharmacist_user', 'X-Account-Category': 'pharmacist' }
          });
          refreshSubscription?.();
        } catch {}
      }}
      language={language}
    />
    {data.loading ? <LoadingIndicator label="Loading local reference status…" /> : <div className="metric-grid">
      <Metric icon={Pill} label="Medication reference" value={Object.keys(data.drugs).length.toString()} detail="Entries in local dataset" color="blue" />
      <Metric icon={Database} label="Official publications" value={officialDocs.length.toString()} detail="Ingested for medical RAG" color="green" />
      <Metric icon={BrainCircuit} label="Patient risk model" value="Unavailable" detail="Saved model is not clinically validated" color="violet" />
      <Metric icon={Activity} label="Patient history" value="Not stored" detail="Assessments are session only" color="amber" />
    </div>}
    <div className="overview-grid"><section className="surface-card"><div className="card-heading"><div><span className="section-kicker">QUICK ACCESS</span><h3>Clinical tools</h3></div><span className="card-heading-icon"><Activity size={17} /></span></div><div className="quick-links"><QuickLink icon={ClipboardCheck} title="Patient assessment" detail="Patient context and medication review" onClick={() => setSection('assessment')} /><QuickLink icon={Pill} title="Medication management" detail="Search or select from the local catalog" onClick={() => setSection('medications')} /><QuickLink icon={QrCode} title="QR medicine lookup" detail="Scan a catalog medicine code" onClick={() => setSection('scanner')} /><QuickLink icon={BookOpen} title="Official knowledge" detail="Browse ingested source publications" onClick={() => setSection('knowledge')} /></div></section>
      <section className="surface-card"><div className="card-heading"><div><span className="section-kicker">ACTIVITY</span><h3>Workspace status</h3></div><span className="card-heading-icon green"><Clock3 size={17} /></span></div><div className="activity-empty"><div className="activity-mark"><ClipboardList size={22} /></div><strong>No saved patient activity</strong><p>Assessments are processed for this session and are not stored in a patient history database.</p><button className="text-button" onClick={() => setSection('assessment')}>Create an assessment <ArrowRight size={14} /></button></div><div className="model-status-line"><span>Clinical model</span><RiskBadge level={data.ml?.ml_enabled ? 'Available' : 'Unavailable'} /></div></section></div>
    <div className="clinical-note"><ShieldCheck size={18} /><p><strong>Clinical note</strong><br />Local interaction results cover only entries in the installed reference dataset. No match does not establish that a combination is safe.</p></div>
  </div>;
}
function Metric({ icon: Icon, label, value, detail, color }: { icon: typeof Pill; label: string; value: string; detail: string; color: string }) { return <article className="metric-card"><div className={`metric-icon ${color}`}><Icon size={18} /></div><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>; }
function QuickLink({ icon: Icon, title, detail, onClick }: { icon: typeof Pill; title: string; detail: string; onClick: () => void }) { return <button className="quick-link" onClick={onClick}><span className="quick-icon"><Icon size={17} /></span><span><strong>{title}</strong><small>{detail}</small></span><ChevronRight size={16} /></button>; }

function PatientAssessment(props: {
  patientId: string; setPatientId: (v: string) => void; patientName: string; setPatientName: (v: string) => void;
  age: string; setAge: (v: string) => void; weight: string; setWeight: (v: string) => void; gender: string; setGender: (v: string) => void;
  conditions: string; setConditions: (v: string) => void; history: string; setHistory: (v: string) => void; allergies: string; setAllergies: (v: string) => void;
  kidneyFunction: string; setKidneyFunction: (v: string) => void;
  liverFunction: string; setLiverFunction: (v: string) => void;
  pregnancyStatus: string; setPregnancyStatus: (v: string) => void;
  medications: string[]; setMedications: (v: string[]) => void; medSearch: string; setMedSearch: (v: string) => void; filteredMeds: string[];
  busy: boolean; error: string; onSubmit: (e: React.FormEvent) => void;
  subscription?: UserSubscription | null;
  onUpgrade?: () => void;
}) {
  return <div className="workspace-content assessment-layout"><form className="surface-card assessment-form" onSubmit={props.onSubmit}>
    <div className="form-section-head"><span className="step-number">01</span><div><h3>Patient information</h3><p>Information is used for this assessment only and is not saved.</p></div></div>
    <div className="form-grid"><label>Patient ID<input value={props.patientId} onChange={(e) => props.setPatientId(e.target.value)} required placeholder="Enter patient identifier" /></label><label>Full name<input value={props.patientName} onChange={(e) => props.setPatientName(e.target.value)} required placeholder="Patient name" /></label><label>Age<input type="number" min="0" max="120" value={props.age} onChange={(e) => props.setAge(e.target.value)} required /></label><label>Weight (kg)<input type="number" min="1" max="300" step="0.1" value={props.weight} onChange={(e) => props.setWeight(e.target.value)} required /></label><label>Gender <select value={props.gender} onChange={(e) => props.setGender(e.target.value)}><option value="">Not specified</option><option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option></select></label><label>Known allergies<input value={props.allergies} onChange={(e) => props.setAllergies(e.target.value)} placeholder="Separate with commas" /></label></div>
    <div className="form-grid" style={{ marginTop: '10px' }}>
      <label>Kidney function (eGFR)
        <select value={props.kidneyFunction} onChange={(e) => props.setKidneyFunction(e.target.value)}>
          <option value="">Not specified</option>
          <option value="Normal (eGFR >= 90)">Normal (eGFR &gt;= 90 mL/min)</option>
          <option value="Mild impairment (eGFR 60-89)">Mild impairment (eGFR 60-89 mL/min)</option>
          <option value="Moderate impairment (eGFR 30-59)">Moderate impairment (eGFR 30-59 mL/min)</option>
          <option value="Severe impairment (eGFR < 30)">Severe impairment (eGFR &lt; 30 mL/min)</option>
        </select>
      </label>
      <label>Liver function
        <select value={props.liverFunction} onChange={(e) => props.setLiverFunction(e.target.value)}>
          <option value="">Not specified</option>
          <option value="Normal hepatic function">Normal hepatic function</option>
          <option value="Mild impairment (Child-Pugh A)">Mild impairment (Child-Pugh A)</option>
          <option value="Moderate impairment (Child-Pugh B)">Moderate impairment (Child-Pugh B)</option>
          <option value="Severe impairment (Child-Pugh C)">Severe impairment (Child-Pugh C)</option>
        </select>
      </label>
      <label>Pregnancy / Lactation
        <select value={props.pregnancyStatus} onChange={(e) => props.setPregnancyStatus(e.target.value)}>
          <option value="">Not applicable / Not specified</option>
          <option value="Not pregnant">Not pregnant</option>
          <option value="Pregnant (1st trimester)">Pregnant (1st trimester)</option>
          <option value="Pregnant (2nd trimester)">Pregnant (2nd trimester)</option>
          <option value="Pregnant (3rd trimester)">Pregnant (3rd trimester)</option>
          <option value="Nursing / Lactating">Nursing / Lactating</option>
        </select>
      </label>
    </div>
    <div className="form-section-head section-separator"><span className="step-number">02</span><div><h3>Clinical context</h3><p>Share only information relevant to this review.</p></div></div>
    <label className="field-block">Medical conditions<input value={props.conditions} onChange={(e) => props.setConditions(e.target.value)} placeholder="e.g. hypertension, asthma" /></label><label className="field-block">Relevant medical history<textarea rows={3} value={props.history} onChange={(e) => props.setHistory(e.target.value)} placeholder="Optional relevant history" maxLength={4000} /></label>
    <div className="form-section-head section-separator"><span className="step-number">03</span><div><h3>Medication regimen</h3><p>Select medicines from the available local reference.</p></div></div>
    <MedicationPicker search={props.medSearch} setSearch={props.setMedSearch} filtered={props.filteredMeds} medications={props.medications} setMedications={props.setMedications} />
    {props.error && <ErrorState message={props.error} />}
    {props.subscription?.is_quota_exceeded && (
      <div className="quota-limit-banner" style={{ margin: '16px 0' }}>
        <AlertOctagon size={24} className="banner-icon-danger" />
        <div className="quota-limit-content">
          <strong>Monthly analysis quota reached ({props.subscription.used_quota} / {props.subscription.monthly_quota})</strong>
          <p>You have reached the monthly analysis quota for your {props.subscription.plan_name} plan. Additional requests are paused without penalty. Upgrade your plan to continue running patient assessments immediately.</p>
          {props.onUpgrade && <button type="button" className="button-primary small-button" onClick={props.onUpgrade}>Upgrade plan for more analyses <ArrowRight size={14} /></button>}
        </div>
      </div>
    )}
    <div className="form-submit-row"><span><ShieldCheck size={16} />For clinician review only</span><button className="button-primary" disabled={props.busy || props.medications.length < 2 || Boolean(props.subscription?.is_quota_exceeded)}>{props.busy ? <><span className="button-spinner" />Analyzing…</> : <>Run medication assessment <ArrowRight size={16} /></>}</button></div>
  </form><aside className="assessment-aside"><div className="aside-card blue-aside"><div className="aside-icon"><Activity size={19} /></div><h3>What this assessment does</h3><p>Checks selected medicines against known pairwise interaction entries, then generates a structured local clinical report.</p><ul><li>Structured interaction matching</li><li>Local ML risk insight when available</li><li>Qwen report drafting through Ollama</li></ul></div><div className="aside-card safety-aside"><ShieldAlert size={19} /><div><strong>Important limitation</strong><p>The local dataset is not a complete interaction resource. Verify findings with a pharmacist or physician.</p></div></div></aside></div>;
}

function MedicationPicker({ search, setSearch, filtered, medications, setMedications }: { search: string; setSearch: (s: string) => void; filtered: string[]; medications: string[]; setMedications: (s: string[]) => void }) {
  return <div className="medication-picker"><div className="picker-search"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search local medication dataset" /><span>LOCAL</span></div>
    {search && <div className="picker-results">{filtered.length ? filtered.map((name) => <button type="button" key={name} onClick={() => { setMedications([...medications, name]); setSearch(''); }}><Pill size={15} />{name}<Plus size={15} /></button>) : <p>No available medication matches.</p>}</div>}
    {!medications.length ? <div className="picker-empty">Add at least two medications to run an interaction assessment.</div> : <div className="selected-medications">{medications.map((name) => <div className="selected-med" key={name}><span><Pill size={16} />{name}</span><button type="button" onClick={() => setMedications(medications.filter((item) => item !== name))} aria-label={`Remove ${name}`}><X size={15} /></button></div>)}</div>}
  </div>;
}

function MedicationManagement({ data, medications, setMedications, onAssess }: { data: DataState; medications: string[]; setMedications: (v: string[]) => void; onAssess: () => void }) {
  const [search, setSearch] = useState('');
  const [showDetails, setShowDetails] = useState('');
  const names = Object.keys(data.drugs).filter((name) => name.toLowerCase().includes(search.toLowerCase())).sort((a, b) => a.localeCompare(b));
  return <div className="workspace-content"><div className="surface-card catalog-toolbar"><div><span className="section-kicker">LOCAL MEDICATION REFERENCE</span><h3>Medication management</h3><p>{names.length} of {Object.keys(data.drugs).length} available entries</p></div><label className="catalog-search"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search medicines" /></label></div>
    <div className="selected-regimen surface-card"><div><strong>Current assessment regimen</strong><span>{medications.length} medicines selected</span></div><div className="regimen-tags">{medications.map((med) => <span key={med}>{med}<button onClick={() => setMedications(medications.filter((x) => x !== med))} aria-label={`Remove ${med}`}><X size={13} /></button></span>)}{!medications.length && <small>No medicines selected yet.</small>}</div><button className="button-primary small-button" onClick={onAssess}>Continue to assessment <ArrowRight size={14} /></button></div>
    {!names.length ? <EmptyState icon={<Search size={22} />} title="No medication matches" detail="Try another name or check that the local medication reference is available." /> : <div className="medication-catalog">{names.map((name) => <MedicationCard key={name} name={name} record={data.drugs[name]} selected={medications.includes(name)} onToggle={() => setMedications(medications.includes(name) ? medications.filter((x) => x !== name) : [...medications, name])} details={showDetails === name} toggleDetails={() => setShowDetails(showDetails === name ? '' : name)} />)}</div>}
  </div>;
}

function MedicationCard({ name, record, selected, onToggle, details, toggleDetails }: { name: string; record: DrugRecord; selected: boolean; onToggle: () => void; details: boolean; toggleDetails: () => void }) {
  return <article className="medication-card"><div className="medication-card-head"><div className="medication-symbol"><Pill size={18} /></div><div className="medication-title"><h3>{name}</h3><span>Local structured reference</span></div><button className={`select-med-button ${selected ? 'selected' : ''}`} onClick={onToggle}>{selected ? <><Check size={14} />Added</> : <><Plus size={14} />Add to review</>}</button></div><div className="medication-summary"><p>{record.warning || 'No warning text is available in the local record.'}</p></div>{details && <div className="medication-detail-grid"><div><small>Known interacting entries</small><p>{Array.isArray(record.interactions) && record.interactions.length ? record.interactions.join(', ') : 'No interactions recorded in this local entry.'}</p></div><div><small>Adult maximum dose field</small><p>{String(record.max_dose_adult || 'Not available')} <em>Verify with a clinician.</em></p></div><div><small>Active ingredient</small><p>{String(record.active_ingredient || 'Not available in this dataset')}</p></div></div>}<button className="medication-more" onClick={toggleDetails}>{details ? 'Hide local details' : 'View local details'}<ChevronDown size={15} className={details ? 'rotate' : ''} /></button></article>;
}

function InteractionWorkspace({
  result,
  onStart,
  allDrugs = {},
  onUpdateAnalysis,
}: {
  result: AnalysisResult | null;
  onStart: () => void;
  allDrugs?: DrugMap;
  onUpdateAnalysis?: (res: AnalysisResult) => void;
}) {
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisResult | null>(result);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [foodCategory, setFoodCategory] = useState<string>('all');
  const [expandedEvidence, setExpandedEvidence] = useState<Record<string, boolean>>({});
  const [medications, setMedications] = useState<string[]>(result?.patient?.medications || ['Warfarin', 'Aspirin']);
  const [newMedInput, setNewMedInput] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (result) {
      setCurrentAnalysis(result);
      if (result.patient?.medications?.length) {
        setMedications(result.patient.medications);
      }
    }
  }, [result]);

  const drugKeys = useMemo(() => Object.keys(allDrugs), [allDrugs]);
  const autocompleteList = useMemo(() => {
    const q = newMedInput.trim().toLowerCase();
    if (!q) return [];
    return drugKeys
      .filter((k) => k.toLowerCase().includes(q) && !medications.some((m) => m.toLowerCase() === k.toLowerCase()))
      .slice(0, 8);
  }, [newMedInput, drugKeys, medications]);

  async function handleReevaluate(medsToTest: string[]) {
    if (medsToTest.length < 2) {
      setErrorMsg('Please select at least 2 medications to evaluate pairwise interactions.');
      return;
    }
    setErrorMsg('');
    setIsChecking(true);
    try {
      const response = await api<{
        status: string;
        interaction_details: InteractionDetails;
        patient_risk_assessment: PatientRiskAssessment;
        food_interactions: AnalysisResult['food_interactions'];
      }>('/api/drug-interactions', {
        method: 'POST',
        body: JSON.stringify({
          medications: medsToTest,
          patient: currentAnalysis?.patient || {
            age: 65,
            weight: 70,
            gender: 'unspecified',
            medical_conditions: [],
            medical_history: '',
            allergies: [],
            medications: medsToTest,
          },
        }),
      });

      const updated: AnalysisResult = {
        app_name: currentAnalysis?.app_name || 'ph.Aegis Clinical DSS',
        patient_id: currentAnalysis?.patient_id || 'LIVE-CHECK',
        patient_name: currentAnalysis?.patient_name || 'Quick Regimen Check',
        patient: {
          ...(currentAnalysis?.patient || {
            age: 65,
            weight: 70,
            gender: 'unspecified',
            medical_conditions: [],
            medical_history: '',
            allergies: [],
          }),
          medications: medsToTest,
        },
        generated_at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        report: currentAnalysis?.report || 'Interactive real-time review generated by ph.Aegis Clinical Engine.',
        report_branding: currentAnalysis?.report_branding || 'ph.Aegis Evidence Decision Support',
        ml_enabled: currentAnalysis?.ml_enabled || false,
        risk_assessment: currentAnalysis?.risk_assessment || { status: 'evaluated', prediction: null, message: 'Evaluated against structured clinical databases.' },
        food_interactions: response.food_interactions,
        interaction_details: response.interaction_details,
        patient_risk_assessment: response.patient_risk_assessment,
      };

      setCurrentAnalysis(updated);
      if (onUpdateAnalysis) onUpdateAnalysis(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to evaluate interactions.');
    } finally {
      setIsChecking(false);
    }
  }

  function addMedication(name: string) {
    const clean = name.trim();
    if (!clean) return;
    if (medications.some((m) => m.toLowerCase() === clean.toLowerCase())) return;
    const next = [...medications, clean];
    setMedications(next);
    setNewMedInput('');
    setShowDropdown(false);
    void handleReevaluate(next);
  }

  function removeMedication(name: string) {
    const next = medications.filter((m) => m.toLowerCase() !== name.toLowerCase());
    setMedications(next);
    if (next.length >= 2) {
      void handleReevaluate(next);
    }
  }

  if (!currentAnalysis) {
    return (
      <div className="workspace-content">
        <div className="quick-checker-empty surface-card">
          <div className="quick-checker-icon" style={{ display: 'inline-flex', padding: 16, background: '#eff6ff', borderRadius: '50%', color: '#0284c7', marginBottom: 12 }}>
            <Activity size={32} />
          </div>
          <h3>Clinical Drug Interaction Checker</h3>
          <p>
            Check pairwise drug-drug interactions, patient-specific organ risks, and comprehensive food-drug interactions grounded in authoritative medical datasets.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
            <button className="button-secondary small-button" onClick={() => void handleReevaluate(['Warfarin', 'Aspirin'])}>
              Test: Warfarin + Aspirin
            </button>
            <button className="button-secondary small-button" onClick={() => void handleReevaluate(['Simvastatin', 'Amiodarone'])}>
              Test: Simvastatin + Amiodarone
            </button>
            <button className="button-secondary small-button" onClick={() => void handleReevaluate(['Ciprofloxacin', 'Tetracycline'])}>
              Test: Cipro + Tetracycline
            </button>
            <button className="button-secondary small-button" onClick={() => void handleReevaluate(['Metformin', 'Lisinopril', 'Potassium Chloride'])}>
              Test: Metformin + Lisinopril + KCl
            </button>
          </div>
          <button className="button-primary" onClick={onStart}>
            Start Full Patient Assessment <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  const details = currentAnalysis.interaction_details;
  const patientRisk = currentAnalysis.patient_risk_assessment;
  const foodData = currentAnalysis.food_interactions;
  const pairs = details?.pairs || [];

  // Filter pairs
  const filteredPairs = pairs.filter((p) => {
    const s = (p.severity || '').toLowerCase();
    if (activeFilter === 'major' && !s.includes('major') && !s.includes('contraindicated')) return false;
    if (activeFilter === 'moderate' && !s.includes('moderate')) return false;
    if (activeFilter === 'minor' && !s.includes('minor')) return false;
    if (activeFilter === 'safe' && !p.is_established_safe && !s.includes('no known')) return false;
    if (activeFilter === 'insufficient' && !p.is_insufficient_evidence && !s.includes('unknown') && !s.includes('insufficient')) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchDrug = p.left.toLowerCase().includes(q) || p.right.toLowerCase().includes(q) || (p.drug_a_name || '').toLowerCase().includes(q) || (p.drug_b_name || '').toLowerCase().includes(q);
      const matchMech = (p.mechanism || '').toLowerCase().includes(q);
      const matchSignif = (p.clinical_significance || '').toLowerCase().includes(q);
      if (!matchDrug && !matchMech && !matchSignif) return false;
    }
    return true;
  });

  // Food interactions filtering
  const documentedFood = foodData?.documented_interactions || foodData?.pairs?.filter((f) => !f.is_safe) || [];
  const safeFood = foodData?.safe_combinations || foodData?.pairs?.filter((f) => f.is_safe) || [];
  const filteredFood = documentedFood.filter((f) => {
    if (foodCategory !== 'all' && f.food_category !== foodCategory) return false;
    return true;
  });

  // Banner risk level styling
  const overallLvl = (details.overall_level || details.severity || '').toLowerCase();
  const bannerRiskClass = overallLvl.includes('contraindicated') || overallLvl.includes('critical')
    ? 'risk-critical'
    : overallLvl.includes('major')
    ? 'risk-major'
    : overallLvl.includes('moderate')
    ? 'risk-moderate'
    : overallLvl.includes('minor')
    ? 'risk-minor'
    : overallLvl.includes('safe') || overallLvl.includes('no known')
    ? 'risk-safe'
    : 'risk-insufficient';

  return (
    <div className="workspace-content">
      {/* Interactive Regimen Bar */}
      <div className="clinical-regimen-bar">
        <span className="clinical-regimen-title">Active Regimen:</span>
        {medications.map((med) => (
          <span className="regimen-pill" key={med}>
            <Pill size={13} />
            {med}
            <button
              className="regimen-pill-remove"
              onClick={() => removeMedication(med)}
              title={`Remove ${med}`}
              aria-label={`Remove ${med}`}
            >
              <X size={12} />
            </button>
          </span>
        ))}
        <div className="regimen-add-box">
          <input
            className="regimen-add-input"
            placeholder="+ Add medication..."
            value={newMedInput}
            onChange={(e) => {
              setNewMedInput(e.target.value);
              setShowDropdown(true);
            }}
            onFocus={() => setShowDropdown(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addMedication(newMedInput);
              }
            }}
          />
          {showDropdown && autocompleteList.length > 0 && (
            <div className="regimen-autocomplete-dropdown">
              {autocompleteList.map((drug) => (
                <button
                  key={drug}
                  type="button"
                  className="regimen-autocomplete-item"
                  onClick={() => addMedication(drug)}
                >
                  <Pill size={12} style={{ display: 'inline', marginRight: 6 }} />
                  {drug}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          className="button-secondary small-button"
          onClick={() => void handleReevaluate(medications)}
          disabled={isChecking || medications.length < 2}
          style={{ marginLeft: 'auto' }}
        >
          {isChecking ? <RefreshCw size={13} className="spin" /> : <Activity size={13} />}
          <span>{isChecking ? 'Evaluating...' : 'Re-evaluate Regimen'}</span>
        </button>
      </div>

      {errorMsg && <div className="patient-alert-card alert-major"><AlertTriangle size={16} /><span>{errorMsg}</span></div>}

      {/* A. Overall Interaction Risk Alert Banner */}
      <div className={`overall-risk-banner ${bannerRiskClass}`}>
        <div className="overall-banner-icon">
          {bannerRiskClass === 'risk-critical' || bannerRiskClass === 'risk-major' ? (
            <AlertOctagon size={24} color="#dc2626" />
          ) : bannerRiskClass === 'risk-moderate' ? (
            <AlertTriangle size={24} color="#ea580c" />
          ) : bannerRiskClass === 'risk-minor' ? (
            <Info size={24} color="#ca8a04" />
          ) : bannerRiskClass === 'risk-safe' ? (
            <CheckCircle2 size={24} color="#059669" />
          ) : (
            <CircleHelp size={24} color="#64748b" />
          )}
        </div>
        <div className="overall-banner-content" style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.5, textTransform: 'uppercase', opacity: 0.85 }}>
              CLINICAL RISK STRATIFICATION · {details.source || 'EVIDENCE-BASED ENGINE'}
            </span>
            <RiskBadge level={details.overall_level || details.severity} />
          </div>
          <h3>{details.overall_risk || 'Clinical Interaction Assessment'}</h3>
          <p>{details.summary}</p>
          {details.recommendation && (
            <div className="overall-banner-recommendation">
              <strong>Clinical Direction: </strong>
              <span>{details.recommendation}</span>
            </div>
          )}
        </div>
      </div>

      {/* A. Dashboard KPI Grid */}
      <div className="dashboard-kpi-grid">
        <div className="dashboard-kpi-card kpi-neutral">
          <span className="kpi-label">Unique Pairs</span>
          <span className="kpi-value">{details.total_pairs || 0}</span>
          <span className="kpi-subtext">N×(N-1)/2 matrix</span>
        </div>
        <div className="dashboard-kpi-card kpi-danger">
          <span className="kpi-label">Major / Contraindicated</span>
          <span className="kpi-value">{details.major_count || 0}</span>
          <span className="kpi-subtext">Severe adverse risk</span>
        </div>
        <div className="dashboard-kpi-card kpi-warning">
          <span className="kpi-label">Moderate Risk</span>
          <span className="kpi-value">{details.moderate_count || 0}</span>
          <span className="kpi-subtext">Monitoring indicated</span>
        </div>
        <div className="dashboard-kpi-card kpi-caution">
          <span className="kpi-label">Minor Risk</span>
          <span className="kpi-value">{details.minor_count || 0}</span>
          <span className="kpi-subtext">Minimal significance</span>
        </div>
        <div className="dashboard-kpi-card kpi-safe">
          <span className="kpi-label">No Known Interaction</span>
          <span className="kpi-value">{details.safe_count || 0}</span>
          <span className="kpi-subtext">Verified documentation</span>
        </div>
        <div className="dashboard-kpi-card kpi-neutral">
          <span className="kpi-label">Review Needed</span>
          <span className="kpi-value">{details.insufficient_count || 0}</span>
          <span className="kpi-subtext">Insufficient data</span>
        </div>
      </div>

      {/* Patient-Specific Clinical Risk Assessment Panel */}
      {patientRisk && (
        <section className="patient-risk-box surface-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <span className="section-kicker">INDIVIDUALIZED CLINICAL EVALUATION</span>
              <h3 style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                Patient-Specific Risk Assessment
              </h3>
            </div>
            <RiskBadge level={patientRisk.individualized_risk_score} />
          </div>

          <div className="patient-context-ribbon">
            <span className="patient-context-pill">
              <UserRound size={12} />
              {currentAnalysis.patient.gender} · {currentAnalysis.patient.age} yrs · {currentAnalysis.patient.weight} kg
            </span>
            <span className="patient-context-pill">
              <Activity size={12} />
              Kidney: {currentAnalysis.patient.kidney_function || 'Unrecorded'}
            </span>
            <span className="patient-context-pill">
              <Activity size={12} />
              Liver: {currentAnalysis.patient.liver_function || 'Unrecorded'}
            </span>
            <span className="patient-context-pill">
              <HeartPulse size={12} />
              Pregnancy: {currentAnalysis.patient.pregnancy_status || 'Unrecorded'}
            </span>
          </div>

          {patientRisk.alerts && patientRisk.alerts.length > 0 ? (
            <div style={{ marginTop: 12 }}>
              {patientRisk.alerts.map((alert, idx) => (
                <div
                  key={idx}
                  className={`patient-alert-card ${
                    alert.severity === 'Contraindicated' || alert.severity === 'Major'
                      ? 'alert-major'
                      : 'alert-moderate'
                  }`}
                >
                  <AlertOctagon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>
                      [{alert.category.toUpperCase()}] {alert.title}
                    </strong>
                    <p style={{ margin: 0 }}>{alert.description}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '8px 12px', background: '#f8fafc', borderRadius: 8, fontSize: 11.5, color: '#475569' }}>
              No critical patient-specific contraindications or cross-reactivities flagged for current profile.
            </div>
          )}

          {patientRisk.missing_parameters && patientRisk.missing_parameters.length > 0 && (
            <div className="missing-params-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <AlertCircle size={15} />
                <span>Clinical Documentation Gap: Missing Parameters</span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 11 }}>
                The following parameters are missing and may affect safe drug clearance or teratogenic risk:
              </p>
              <ul>
                {patientRisk.missing_parameters.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* B. Pairwise Drug Interaction Cards Section */}
      <section style={{ marginTop: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="section-kicker">EXHAUSTIVE PAIRWISE MATRIX (N × (N - 1) / 2)</span>
            <h3 style={{ margin: '4px 0 0', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              Pairwise Drug-Drug Interactions
            </h3>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 9, color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="Search pairs, mechanisms..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  fontSize: 11.5,
                  padding: '6px 12px 6px 30px',
                  borderRadius: 20,
                  border: '1px solid #cbd5e1',
                  outline: 'none',
                  width: 200,
                }}
              />
            </div>
          </div>
        </div>

        {/* Filter Navigation Bar */}
        <div className="clinical-tab-bar">
          <button
            className={`clinical-tab-button ${activeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setActiveFilter('all')}
          >
            All Pairs <span className="tab-count">{pairs.length}</span>
          </button>
          <button
            className={`clinical-tab-button ${activeFilter === 'major' ? 'active' : ''}`}
            onClick={() => setActiveFilter('major')}
          >
            Major / Contraindicated <span className="tab-count">{details.major_count || 0}</span>
          </button>
          <button
            className={`clinical-tab-button ${activeFilter === 'moderate' ? 'active' : ''}`}
            onClick={() => setActiveFilter('moderate')}
          >
            Moderate <span className="tab-count">{details.moderate_count || 0}</span>
          </button>
          <button
            className={`clinical-tab-button ${activeFilter === 'minor' ? 'active' : ''}`}
            onClick={() => setActiveFilter('minor')}
          >
            Minor <span className="tab-count">{details.minor_count || 0}</span>
          </button>
          <button
            className={`clinical-tab-button ${activeFilter === 'safe' ? 'active' : ''}`}
            onClick={() => setActiveFilter('safe')}
          >
            No Known Interaction <span className="tab-count">{details.safe_count || 0}</span>
          </button>
          <button
            className={`clinical-tab-button ${activeFilter === 'insufficient' ? 'active' : ''}`}
            onClick={() => setActiveFilter('insufficient')}
          >
            Insufficient Evidence <span className="tab-count">{details.insufficient_count || 0}</span>
          </button>
        </div>

        {/* Cards List */}
        {!filteredPairs.length ? (
          <div className="surface-card no-match-note" style={{ textAlign: 'center', padding: 24 }}>
            <CircleHelp size={20} style={{ margin: '0 auto 8px', color: '#64748b' }} />
            <p style={{ margin: 0, fontWeight: 600 }}>No interaction pairs match the selected filter or search query.</p>
          </div>
        ) : (
          <div className="pairwise-card-list">
            {filteredPairs.map((pair, index) => {
              const pKey = `${pair.left}-${pair.right}-${index}`;
              const pSev = (pair.severity || '').toLowerCase();
              const borderClass = pSev.includes('contraindicated') || pSev.includes('major')
                ? 'border-danger'
                : pSev.includes('moderate')
                ? 'border-warning'
                : pSev.includes('minor')
                ? 'border-caution'
                : pair.is_established_safe || pSev.includes('no known')
                ? 'border-safe'
                : 'border-insufficient';

              const isExpanded = !!expandedEvidence[pKey];

              return (
                <article className={`pairwise-card ${borderClass}`} key={pKey}>
                  <div className="pairwise-card-header">
                    <div className="pairwise-drugs-headline">
                      <MedicationPill name={pair.drug_a_name || pair.left} />
                      <ArrowRight size={16} className="pairwise-arrow" />
                      <MedicationPill name={pair.drug_b_name || pair.right} />
                      {pair.interaction_type && (
                        <span className="pairwise-type-tag">{pair.interaction_type}</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <RiskBadge level={pair.severity} />
                    </div>
                  </div>

                  <div className="pairwise-card-body">
                    {/* Clinical Significance */}
                    <div className="clinical-significance-box">
                      <strong>Clinical Significance: </strong>
                      <span>{pair.clinical_significance || pair.source_warning || 'Documented pharmacological evaluation.'}</span>
                    </div>

                    {/* Mechanism & Adverse Grid */}
                    <div className="clinical-grid-details">
                      <div className="clinical-detail-block">
                        <span className="detail-block-title">
                          <BrainCircuit size={13} />
                          Pharmacological Mechanism
                        </span>
                        <p className="detail-block-content">{pair.mechanism || 'Pharmacological pathway not established.'}</p>
                      </div>

                      <div className="clinical-detail-block">
                        <span className="detail-block-title">
                          <AlertTriangle size={13} />
                          Potential Adverse Effects
                        </span>
                        <p className="detail-block-content">{pair.potential_adverse_effects || 'Adverse effects not characterized.'}</p>
                      </div>
                    </div>

                    {pair.patient_considerations && (
                      <div className="clinical-detail-block">
                        <span className="detail-block-title">
                          <UserRound size={13} />
                          Patient-Specific Risk Factors & Considerations
                        </span>
                        <p className="detail-block-content">{pair.patient_considerations}</p>
                      </div>
                    )}

                    {/* Actionable Clinical Recommendations */}
                    <div className="detail-block-recommendation">
                      <span className="detail-block-title" style={{ color: '#166534', marginBottom: 4 }}>
                        <BadgeCheck size={14} />
                        Evidence-Based Clinical Recommendation
                      </span>
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 600 }}>
                        {pair.clinical_recommendations || 'Proceed with standard clinical vigilance.'}
                      </p>
                    </div>

                    {/* Monitoring Parameters */}
                    {pair.monitoring_parameters && (
                      <div className="detail-block-monitoring">
                        <span className="detail-block-title" style={{ color: '#1e40af', marginBottom: 4 }}>
                          <Clock3 size={14} />
                          Monitoring Parameters & Protocol
                        </span>
                        <p style={{ margin: 0, fontSize: 11.5 }}>{pair.monitoring_parameters}</p>
                      </div>
                    )}

                    {/* Evidence Drawer Toggle */}
                    <button
                      className="evidence-drawer-toggle"
                      onClick={() =>
                        setExpandedEvidence((prev) => ({
                          ...prev,
                          [pKey]: !prev[pKey],
                        }))
                      }
                    >
                      <BookOpen size={13} />
                      <span>
                        {isExpanded ? 'Hide Evidence & Citations' : 'View Supporting Evidence & Citations'}
                        {pair.evidence_sources?.length ? ` (${pair.evidence_sources.length})` : ''}
                      </span>
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>

                    {isExpanded && (
                      <div className="evidence-drawer-content">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                          <span style={{ fontSize: 10.5, fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>
                            Verified Authoritative Medical References
                          </span>
                          {pair.evidence_confidence && (
                            <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 4, background: '#e0f2fe', color: '#0369a1', fontWeight: 700 }}>
                              Confidence: {pair.evidence_confidence}
                            </span>
                          )}
                        </div>
                        {pair.evidence_sources && pair.evidence_sources.length > 0 ? (
                          pair.evidence_sources.map((src, sIdx) => (
                            <div className="evidence-citation-row" key={sIdx}>
                              <ExternalLink size={13} style={{ flexShrink: 0, marginTop: 2, color: '#0284c7' }} />
                              <div style={{ flex: 1 }}>
                                <div>
                                  <strong>{src.title}</strong>
                                  {src.authority && <span> · {src.authority}</span>}
                                  {src.page && <span> (Page/Section: {src.page})</span>}
                                </div>
                                {src.url && (
                                  <a href={src.url} target="_blank" rel="noreferrer">
                                    {src.url} <ArrowUpRight size={11} />
                                  </a>
                                )}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            Local clinical evidence repository · {pair.source || 'ph.Aegis Drug Interaction Catalog'}
                          </div>
                        )}
                        {pair.uncertainty_reason && (
                          <div style={{ marginTop: 8, padding: 8, background: '#fffbeb', borderRadius: 6, fontSize: 11, color: '#92400e' }}>
                            <strong>Uncertainty Note: </strong>
                            {pair.uncertainty_reason}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* C. Food and Beverage Interaction Section */}
      <section className="food-interactions-container">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="section-kicker">DIETARY & NUTRITIONAL SCREEN</span>
            <h3 style={{ margin: '4px 0 0', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              Food & Beverage Interactions
            </h3>
          </div>
          <RiskBadge
            level={
              documentedFood.length
                ? `${documentedFood.length} Documented`
                : 'No food interactions'
            }
          />
        </div>

        {/* 8 Category Tabs */}
        <div className="clinical-tab-bar">
          <button
            className={`clinical-tab-button ${foodCategory === 'all' ? 'active' : ''}`}
            onClick={() => setFoodCategory('all')}
          >
            All Food Items <span className="tab-count">{documentedFood.length}</span>
          </button>
          {[
            'Fruits',
            'Vegetables',
            'Dairy products',
            'Alcohol',
            'Coffee and caffeine',
            'Grapefruit and citrus products',
            'Vitamin and mineral supplements',
            'Common dietary supplements',
          ].map((cat) => {
            const count = documentedFood.filter((f) => f.food_category === cat).length;
            return (
              <button
                key={cat}
                className={`clinical-tab-button ${foodCategory === cat ? 'active' : ''}`}
                onClick={() => setFoodCategory(cat)}
              >
                {cat} <span className="tab-count">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Documented Interactions Grid */}
        {filteredFood.length > 0 ? (
          <div className="food-grid-list">
            {filteredFood.map((item, idx) => (
              <article className="food-interaction-card" key={idx}>
                <div className="food-card-header">
                  <div className="food-card-title">
                    <Utensils size={14} style={{ display: 'inline', marginRight: 6, color: '#d97706' }} />
                    {item.drug} + {item.food}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {item.food_category && <span className="food-category-pill">{item.food_category}</span>}
                    <RiskBadge level={item.severity} />
                  </div>
                </div>

                <div className="food-card-mechanism">
                  {item.affected_pharmacokinetics && (
                    <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: 2 }}>
                      Path: {item.affected_pharmacokinetics}
                    </div>
                  )}
                  {item.mechanism || item.description}
                </div>

                {item.clinical_consequences && (
                  <div style={{ fontSize: 11, color: '#b91c1c', fontWeight: 500 }}>
                    <strong>Consequences: </strong>
                    {item.clinical_consequences}
                  </div>
                )}

                <div className="food-card-recommendation">
                  <strong>Dietary Direction: </strong>
                  <span>{item.dietary_recommendations || item.precaution}</span>
                </div>

                {item.source && (
                  <div style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                    Source: {item.source.title} ({item.source.authority})
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="surface-card" style={{ padding: 18, fontSize: 12, color: '#64748b' }}>
            No documented adverse food interactions found in category "{foodCategory}" for the active regimen.
          </div>
        )}

        {/* Documented Safe Combinations */}
        {safeFood.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: '#166534', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={16} />
              Documented Safe Dietary Pairings ({safeFood.length})
            </h4>
            <div className="food-grid-list">
              {safeFood.map((sItem, sIdx) => (
                <article className="food-interaction-card safe-food-card" key={sIdx}>
                  <div className="food-card-header">
                    <div className="food-card-title">
                      <CheckCircle2 size={14} style={{ display: 'inline', marginRight: 6, color: '#10b981' }} />
                      {sItem.drug} + {sItem.food}
                    </div>
                    <RiskBadge level="Safe / No known interaction" />
                  </div>
                  <div className="food-card-mechanism">{sItem.description || 'Verified safe dietary pairing.'}</div>
                  <div className="food-card-recommendation">{sItem.dietary_recommendations || sItem.precaution}</div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* D. Dedicated Clinical Recommendations Panel */}
      <section className="clinical-recommendations-panel">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div style={{ padding: 8, background: '#eff6ff', borderRadius: 8, color: '#0284c7' }}>
            <BadgeCheck size={22} />
          </div>
          <div>
            <span className="section-kicker">EXECUTIVE CLINICAL ACTION PLAN</span>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0f172a' }}>
              Actionable Clinical Recommendations
            </h3>
          </div>
        </div>

        {/* Urgency Group 1: Contraindicated / Avoid */}
        {details.major_count > 0 && (
          <div className="rec-urgency-section">
            <div className="rec-urgency-title urgency-high">
              <AlertOctagon size={15} />
              High Priority: Avoid / Contraindicated Combinations
            </div>
            {pairs
              .filter((p) => (p.severity || '').toLowerCase().includes('major') || (p.severity || '').toLowerCase().includes('contraindicated'))
              .map((p, i) => (
                <div className="rec-item-card border-red" key={i}>
                  <strong>{p.drug_a_name || p.left} + {p.drug_b_name || p.right}: </strong>
                  {p.clinical_recommendations}
                </div>
              ))}
          </div>
        )}

        {/* Urgency Group 2: Timing / Spacing */}
        {(() => {
          const timingNotes: string[] = [];
          const allText = pairs.map((p) => `${p.left} ${p.right} ${p.drug_a_name} ${p.drug_b_name} ${p.mechanism}`).join(' ').toLowerCase();
          if (allText.includes('cipro') || allText.includes('tetra') || allText.includes('doxy') || allText.includes('fluoroquinolone')) {
            timingNotes.push('Separate multivalent cation administration (calcium, dairy, antacids, iron) from fluoroquinolones and tetracyclines by at least 2 to 4 hours to avoid chelation.');
          }
          if (allText.includes('thyroxine') || allText.includes('synthroid') || allText.includes('eltroxin')) {
            timingNotes.push('Take Levothyroxine on an empty stomach with a full glass of water at least 30 to 60 minutes before breakfast, coffee, or caffeinated beverages.');
          }
          filteredFood.forEach((fi) => {
            if (fi.precaution && (fi.precaution.toLowerCase().includes('hour') || fi.precaution.toLowerCase().includes('timing') || fi.precaution.toLowerCase().includes('empty stomach') || fi.precaution.toLowerCase().includes('separate'))) {
              if (!timingNotes.includes(fi.precaution)) timingNotes.push(fi.precaution);
            }
          });
          if (timingNotes.length === 0) return null;
          return (
            <div className="rec-urgency-section">
              <div className="rec-urgency-title urgency-timing">
                <Clock3 size={15} />
                Administration Timing Separations
              </div>
              {timingNotes.map((note, idx) => (
                <div className="rec-item-card border-orange" key={idx}>
                  {note}
                </div>
              ))}
            </div>
          );
        })()}

        {/* Urgency Group 3: Monitoring Protocols */}
        <div className="rec-urgency-section">
          <div className="rec-urgency-title urgency-monitoring">
            <Activity size={15} />
            Laboratory & Diagnostic Monitoring Protocols
          </div>
          {pairs
            .filter((p) => p.monitoring_parameters)
            .slice(0, 4)
            .map((p, i) => (
              <div className="rec-item-card border-blue" key={i}>
                <strong>{p.drug_a_name || p.left} + {p.drug_b_name || p.right}: </strong>
                {p.monitoring_parameters}
              </div>
            ))}
        </div>

        {/* Urgency Group 4: Dietary Safeguards */}
        {documentedFood.length > 0 && (
          <div className="rec-urgency-section">
            <div className="rec-urgency-title urgency-diet">
              <Utensils size={15} />
              Nutritional & Dietary Safeguards
            </div>
            {documentedFood.slice(0, 3).map((f, i) => (
              <div className="rec-item-card border-green" key={i}>
                <strong>{f.drug} with {f.food}: </strong>
                {f.dietary_recommendations || f.precaution}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Clinical Disclaimer Note */}
      <div className="clinical-note" style={{ marginTop: 28 }}>
        <ShieldCheck size={18} />
        <p>
          <strong>Clinical Decision Support Disclaimer: </strong>
          This interaction review is synthesized from authoritative structured datasets (FDA DailyMed, NIH MedlinePlus, ACC/AHA guidelines). It is intended to assist, not replace, clinical judgment by a licensed pharmacist or physician.
        </p>
      </div>
    </div>
  );
}

function MedicationPill({ name, ingredient }: { name: string; ingredient?: string }) {
  return (
    <span className="interaction-med-pill">
      <Pill size={14} />
      <strong>{name}</strong>
      {ingredient && ingredient.toLowerCase() !== name.toLowerCase() && (
        <small style={{ opacity: 0.75, fontWeight: 500, marginLeft: 4 }}>({ingredient})</small>
      )}
    </span>
  );
}

function ScannerWorkspace({ drugs, onUnknown }: { drugs: DrugMap; onUnknown: (code: string) => void }) {
  const [value, setValue] = useState(''); const [medicine, setMedicine] = useState<Record<string, unknown> | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function lookup(raw: string) {
    const code = raw.trim(); if (!code) return;
    setBusy(true); setError(''); setMedicine(null); setValue(code);
    try { const result = await api<{ medicine: Record<string, unknown> }>('/api/medicines/lookup', { method: 'POST', body: JSON.stringify({ qr_code: code }) }); setMedicine(result.medicine); }
    catch (err) {
      const exact = Object.keys(drugs).find((name) => name.toLowerCase() === code.toLowerCase());
      if (exact) setMedicine({ name: exact, drug_details: drugs[exact] });
      else { setError(err instanceof Error ? err.message : 'Medicine not found in the QR catalog.'); onUnknown(code); }
    } finally { setBusy(false); }
  }
  return <div className="workspace-content scanner-layout"><section className="surface-card"><div className="card-heading"><div><span className="section-kicker">QR MEDICINE LOOKUP</span><h3>Scan or enter a code</h3><p>Lookup uses the existing local medicine catalog endpoint.</p></div><span className="card-heading-icon"><QrCode size={18} /></span></div><QrScanner onFound={(code) => void lookup(code)} /><form className="manual-qr-form" onSubmit={(e) => { e.preventDefault(); void lookup(value); }}><label>Medicine QR value or catalog ID<input value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. MED-001" /></label><button className="button-primary" disabled={busy || !value.trim()}>{busy ? 'Looking upâ€¦' : 'Find medicine'}<Search size={15} /></button></form>{error && <ErrorState message={error} />}</section><section className="surface-card scan-result"><div className="card-heading"><div><span className="section-kicker">LOOKUP RESULT</span><h3>Medicine information</h3></div></div>{busy ? <LoadingIndicator label="Searching the medicine catalogâ€¦" /> : medicine ? <MedicineDetails medicine={medicine} /> : <EmptyState icon={<Pill size={22} />} title="No medicine selected" detail="Scan a catalog QR code or enter a medicine ID to see available information." />}</section></div>;
}
function MedicineDetails({ medicine }: { medicine: Record<string, unknown> }) {
  const details = (medicine.drug_details || {}) as DrugRecord;
  const fields = [['Medicine ID', medicine.id], ['Strength', medicine.strength], ['Dosage form', medicine.dosage_form], ['Manufacturer', medicine.manufacturer], ['Active ingredient', medicine.active_ingredient], ['Usage in catalog', medicine.usage]] as const;
  return <div className="medicine-detail-view"><div className="medicine-detail-title"><span className="medication-symbol"><Pill size={19} /></span><div><h3>{String(medicine.name || 'Medication')}</h3><span>{String(medicine.drug_key || 'Catalog record')}</span></div></div><div className="detail-pairs">{fields.filter(([, value]) => value).map(([label, value]) => <div key={label}><small>{label}</small><p>{String(value)}</p></div>)}</div><div className="warning-box"><ShieldAlert size={17} /><p>{String(medicine.warning || details.warning || 'No warning is available in this local record.')}</p></div>{Array.isArray(details.interactions) && <div className="known-interactions"><strong>Interactions listed in local dataset</strong><p>{details.interactions.join(', ') || 'None listed'}</p></div>}<small className="local-source-note">Source: ph.Aegis local medication catalog. This is not an official leaflet.</small></div>;
}

function ClinicalReports({ result, onExport }: { result: AnalysisResult | null; onExport: () => void }) {
  if (!result) return <div className="workspace-content"><EmptyState icon={<FileText size={22} />} title="No session report yet" detail="Clinical reports appear here after an assessment. The application does not save patient report history." /></div>;
  return <div className="workspace-content"><article className="report-paper surface-card"><div className="report-paper-top"><div><span className="section-kicker">PH.AEGIS · CLINICAL DECISION SUPPORT</span><h2>Medication safety report</h2><p>Generated {result.generated_at}</p></div><div className="report-tools"><button className="button-secondary" onClick={() => window.print()}><Printer size={15} />Print</button><button className="button-secondary" onClick={onExport}><Download size={15} />Export text</button></div></div><div className="report-patient-grid"><div><small>Patient</small><strong>{result.patient_name}</strong></div><div><small>Patient ID</small><strong>{result.patient_id}</strong></div><div><small>Age / weight</small><strong>{result.patient.age} years · {result.patient.weight} kg</strong></div><div><small>Medical history</small><strong>{result.patient.medical_history || 'Not provided'}</strong></div><div><small>Medications</small><strong>{result.patient.medications.join(', ')}</strong></div><div><small>Allergies</small><strong>{result.patient.allergies.join(', ') || 'None reported'}</strong></div><div><small>Conditions</small><strong>{result.patient.medical_conditions.join(', ') || 'Not provided'}</strong></div></div><div className="report-risk-strip"><span>Pairwise interaction check · {result.interaction_details.source}</span><RiskBadge level={result.interaction_details.severity} /></div><section className="report-body"><h3>Drug–Drug database findings</h3><p>{result.interaction_details.summary}</p>{result.interaction_details.pairs.map((pair, index) => <p key={`${pair.left}-${pair.right}-${index}`}>{pair.left} · {pair.right}: {pair.source_warning}</p>)}<h3>Drug–Food findings</h3><p>{result.food_interactions.message}</p>{result.food_interactions.pairs.map((item, index) => <p key={`${item.drug}-${item.food}-${index}`}>{item.drug} · {item.food}: {item.description} Source: {item.source.title}, {item.source.authority}, page {item.source.page} ({item.source.url})</p>)}<h3>Model risk assessment</h3><p>{result.risk_assessment.message} Status: {result.risk_assessment.status}.</p><h3>Qwen-generated explanation</h3><pre>{result.report}</pre></section><div className="report-signoff"><ShieldCheck size={16} />{result.report_branding}</div></article></div>;
}

function KnowledgeWorkspace({ docs, loading }: { docs: MedicalDocument[]; loading: boolean }) {
  if (loading) return <div className="workspace-content"><LoadingIndicator label="Loading publication recordsâ€¦" /></div>;
  const ingested = docs.filter((doc) => doc.ingestion_status === 'ingested'); const excluded = docs.filter((doc) => doc.ingestion_status !== 'ingested');
  return <div className="workspace-content"><div className="knowledge-intro surface-card"><div className="knowledge-intro-icon"><BookOpen size={23} /></div><div><span className="section-kicker">SOURCE LIBRARY</span><h3>Official medical knowledge</h3><p>Documents shown here are locally available to the RAG pipeline. A source is cited only when relevant passages are retrieved.</p></div><div className="knowledge-count"><strong>{ingested.length}</strong><span>ingested documents</span></div></div>
    {ingested.length ? <div className="document-grid">{ingested.map((doc) => <article className="document-card" key={doc.source_url}><div className="document-card-top"><span className="document-type"><FileText size={16} />OFFICIAL PUBLICATION</span><span className="ingested-badge"><i />In knowledge base</span></div><h3>{doc.title}</h3><p className="document-authority">{doc.authority}</p><div className="document-meta"><span>Published {doc.publication_date}</span><span>{doc.pdf_pages} PDF pages</span></div><div className="document-date">Retrieved {doc.retrieval_date}</div><a className="document-open" href={doc.source_url} target="_blank" rel="noreferrer">Open original publication <ExternalLink size={14} /></a></article>)}</div> : <EmptyState title="No official documents ingested" detail="Ingest verified MOHP or EDA publications to make them available to the assistant." />}
    {excluded.length > 0 && <section className="excluded-docs"><span className="section-kicker">NOT AVAILABLE TO ANSWER FROM</span>{excluded.map((doc) => <div className="excluded-document" key={doc.source_url}><AlertTriangleIcon /><div><strong>{doc.title}</strong><p>{doc.exclusion_reason || 'This document has not been ingested.'}</p></div><a href={doc.source_url} target="_blank" rel="noreferrer">Original PDF <ArrowUpRight size={14} /></a></div>)}</section>}
  </div>;
}
function AlertTriangleIcon() { return <ShieldAlert size={18} />; }

type GeneralTab = 'home' | 'medications' | 'assistant' | 'knowledge' | 'scanner';
function GeneralUsers({ language, setLanguage }: { language: Language; setLanguage: (v: Language) => void }) {
  const [tab, setTab] = useState<GeneralTab>('home');
  const [drugs, setDrugs] = useState<DrugMap>({}); const [docs, setDocs] = useState<MedicalDocument[]>([]);
  const [loading, setLoading] = useState(true); const [loadError, setLoadError] = useState('');
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);

  useEffect(() => {
    Promise.allSettled([api<DrugMap>('/api/drugs'), api<{ documents: MedicalDocument[] }>('/api/medical-documents')]).then((results) => {
      if (results[0].status === 'fulfilled') setDrugs(results[0].value); else setLoadError('Medication reference could not be loaded.');
      if (results[1].status === 'fulfilled') setDocs(results[1].value.documents);
      setLoading(false);
    });
    api<UserSubscription>('/api/subscription/current', {
      headers: { 'X-User-Id': 'individual_user', 'X-Account-Category': 'individual' },
    }).then(setSubscription).catch(() => {});
  }, []);
  const nav: { id: GeneralTab; label: string; icon: typeof HeartPulse }[] = [
    { id: 'home', label: language === 'ar' ? 'الرئيسية' : 'Explore', icon: HeartPulse },
    { id: 'medications', label: language === 'ar' ? 'معلومات الأدوية' : 'Medication search', icon: Pill },
    { id: 'assistant', label: language === 'ar' ? 'المساعد الطبي' : 'AI assistant', icon: MessageCircle },
    { id: 'knowledge', label: language === 'ar' ? 'المراجع الطبية' : 'Medical references', icon: BookOpen },
    { id: 'scanner', label: language === 'ar' ? 'ماسح الأدوية' : 'Medicine QR', icon: QrCode },
  ];
  return <div className="general-app"><header className="general-topbar"><Brand /><nav className="general-nav">{nav.map(({ id, label }) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}</nav><div className="portal-top-actions"><LanguageSwitch language={language} setLanguage={setLanguage} /><Link to="/" className="back-home"><ArrowLeft size={15} />Home</Link></div></header>
    {loadError && <div className="general-content"><ErrorState message={loadError} /></div>}
    <main className="general-content">
      {tab === 'home' && <GeneralHome language={language} setTab={setTab} docs={docs} loading={loading} subscription={subscription} />}
      {tab === 'medications' && <GeneralMedicationSearch drugs={drugs} loading={loading} />}
      {tab === 'assistant' && <div className="general-assistant-page"><div className="general-page-heading"><span className="section-kicker">PERSONAL HEALTH INFORMATION</span><h1>Ask with confidence.</h1><p>Clear answers grounded in official Egyptian medical publications currently in the local library.</p></div><MedicalChat /></div>}
      {tab === 'knowledge' && <div className="general-knowledge-page"><div className="general-page-heading"><span className="section-kicker">OFFICIAL REFERENCES</span><h1>Medical knowledge library</h1><p>See which Egyptian publications are available to support the assistant's answers.</p></div><KnowledgeWorkspace docs={docs} loading={loading} /></div>}
      {tab === 'scanner' && <div className="general-scanner-page"><div className="general-page-heading"><span className="section-kicker">MEDICINE LOOKUP</span><h1>Scan or look up a medicine</h1><p>Searches the local ph.Aegis medicine catalog. Catalog details are not a substitute for an approved product leaflet.</p></div><GeneralScanner /></div>}
    </main><footer className="general-footer"><Brand /><span>Medical information and decision support · Not a substitute for professional care</span></footer>
  </div>;
}

function GeneralHome({ language, setTab, docs, loading, subscription }: { language: Language; setTab: (t: GeneralTab) => void; docs: MedicalDocument[]; loading: boolean; subscription?: UserSubscription | null }) {
  const activeDocs = docs.filter((doc) => doc.ingestion_status === 'ingested').length;
  return <>
    <section className="general-hero"><div className="general-hero-copy"><span className="eyebrow"><span className="eyebrow-dot" />PERSONAL HEALTH · PH.AEGIS</span><h1>{language === 'ar' ? <>صحتك.<br /><em>بمعرفة أوضح.</em></> : <>Your health.<br /><em>Better informed.</em></>}</h1><p>{language === 'ar' ? 'اكتشف معلومات الأدوية وافهم المخاطر واسأل المساعد الطبي المدعوم بمراجع مصرية موثوقة.' : 'Discover medication information, understand potential risks, and ask an AI assistant grounded in trusted Egyptian medical references.'}</p><div className="hero-actions"><button className="button-primary button-large" onClick={() => setTab('assistant')}>Ask the medical assistant <ArrowRight size={16} /></button><button className="button-link" onClick={() => setTab('medications')}>Search medication <ArrowUpRight size={15} /></button></div><div className="general-trust-line"><ShieldCheck size={16} />Source references are shown with supported answers</div></div><div className="general-hero-art"><div className="assistant-art-backdrop" /><div className="assistant-portrait"><div className="portrait-halo" /><div className="portrait-head"><div className="portrait-hair" /><div className="portrait-face"><span className="portrait-eye left" /><span className="portrait-eye right" /><span className="portrait-smile" /></div><div className="portrait-neck" /><div className="portrait-coat"><div className="coat-center" /><div className="coat-stethoscope" /></div></div></div><div className="assistant-status-card"><span><Sparkles size={15} /></span><div><strong>ph.Aegis Assistant</strong><small>Grounded in local references</small></div><i /></div><div className="assistant-reference-card"><BookOpen size={17} /><span>{loading ? 'Loading source library…' : `${activeDocs} official documents available`}</span></div></div></section>
    <div className="general-quick-grid"><button onClick={() => setTab('medications')}><span className="quick-icon"><Search size={18} /></span><span><strong>Medication search</strong><small>Browse locally available information</small></span><ArrowUpRight size={15} /></button><button onClick={() => setTab('assistant')}><span className="quick-icon mint"><MessageCircle size={18} /></span><span><strong>Ask a health question</strong><small>Get evidence-linked responses</small></span><ArrowUpRight size={15} /></button><button onClick={() => setTab('knowledge')}><span className="quick-icon violet"><BookOpen size={18} /></span><span><strong>Medical references</strong><small>Browse official source documents</small></span><ArrowUpRight size={15} /></button></div>
    <div className="surface-card" style={{ margin: '16px 0', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{ width: '40px', height: '40px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8' }}>
          <CreditCard size={20} />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <strong style={{ fontSize: '15px' }}>{subscription?.plan_name || 'Individual Free Plan'}</strong>
            <span className="status-pill status-verified" style={{ fontSize: '11px', padding: '1px 8px' }}>Active</span>
          </div>
          <p style={{ margin: '2px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            {subscription ? `${subscription.remaining_quota} of ${subscription.monthly_quota} analyses remaining this month (Resets ${subscription.reset_date})` : '1 free AI analysis included monthly'}
          </p>
        </div>
      </div>
      <Link to="/pricing" className="button-secondary small-button">
        Explore Plans & Pricing <ArrowRight size={14} />
      </Link>
    </div>
    <section className="general-home-lower"><div className="general-home-copy"><span className="section-kicker">CLEAR INFORMATION, WITH CONTEXT</span><h2>Know what the source says — and when it doesn't.</h2><p>The medical assistant answers from retrieved passages and shows document details. If there isn't enough supporting information, it tells you instead of guessing.</p><button className="text-button" onClick={() => setTab('assistant')}>Explore the medical assistant <ArrowRight size={15} /></button></div><div className="home-safety-card"><div className="safety-card-icon"><ShieldAlert size={20} /></div><span className="section-kicker">A NOTE ON MEDICAL SAFETY</span><h3>Information to support a conversation with your clinician.</h3><p>Don't start, stop, or change a prescribed treatment based on a chatbot response. For emergencies, seek immediate professional medical care.</p></div></section>
    <DrugRequestForm />
  </>;
}

function GeneralMedicationSearch({ drugs, loading }: { drugs: DrugMap; loading: boolean }) {
  const [query, setQuery] = useState(''); const [result, setResult] = useState<{ name: string; record?: DrugRecord; catalog?: Record<string, unknown> } | null>(null); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  const names = Object.keys(drugs).sort((a, b) => a.localeCompare(b));
  async function search(event?: React.FormEvent) {
    event?.preventDefault(); const value = query.trim(); if (!value) return;
    setBusy(true); setMessage(''); setResult(null);
    const exact = names.find((name) => name.toLowerCase() === value.toLowerCase());
    if (exact) {
      try { const response = await api<{ medicine: Record<string, unknown> }>('/api/medicines/lookup', { method: 'POST', body: JSON.stringify({ qr_code: exact }) }); setResult({ name: exact, record: drugs[exact], catalog: response.medicine }); }
      catch (err) { setMessage(err instanceof Error ? err.message : 'The medication catalog lookup failed.'); }
    } else {
      const match = names.find((name) => name.toLowerCase().includes(value.toLowerCase()));
      if (match) setResult({ name: match, record: drugs[match] });
      else {
        try { const pending = await api<{ message: string }>('/api/medication-research', { method: 'POST', body: JSON.stringify({ name: value, identifier: value }) }); setMessage(`${pending.message} A professional review request has been recorded.`); }
        catch (err) { setMessage(err instanceof Error ? err.message : 'No local medication record was found.'); }
      }
    }
    setBusy(false);
  }
  async function searchName(name: string) {
    setQuery(name); setBusy(true); setMessage(''); setResult(null);
    try {
      const response = await api<{ medicine: Record<string, unknown> }>('/api/medicines/lookup', { method: 'POST', body: JSON.stringify({ qr_code: name }) });
      setResult({ name, record: drugs[name], catalog: response.medicine });
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Medication lookup failed.'); }
    finally { setBusy(false); }
  }
  return <section className="medication-search-page"><div className="general-page-heading"><span className="section-kicker">LOCAL MEDICATION REFERENCE</span><h1>Find medication information</h1><p>Search the local ph.Aegis medication dataset and QR catalog. Details may be limited.</p></div><form className="general-search-bar" onSubmit={(e) => void search(e)}><Search size={20} /><input value={query} onChange={(e) => setQuery(e.target.value)} list="available-drugs" placeholder="Search a medicine by nameâ€¦" aria-label="Medication name" /><datalist id="available-drugs">{names.map((name) => <option key={name} value={name} />)}</datalist><button className="button-primary" disabled={busy || !query.trim()}>{busy ? 'Searchingâ€¦' : 'Search'}</button></form>
    {loading ? <LoadingIndicator label="Loading medication referenceâ€¦" /> : message ? <ErrorState message={message} /> : result ? <MedicationInformation result={result} /> : <div className="search-guidance"><div><span><Pill size={17} /></span><strong>Available locally</strong><small>{names.length} medication records</small></div><div><span><ShieldAlert size={17} /></span><strong>Use with care</strong><small>Not a product-specific official leaflet</small></div><div><span><MessageCircle size={17} /></span><strong>Ask a question</strong><small>Assistant uses ingested documents</small></div></div>}
    {!result && !message && !loading && <div className="common-meds-section"><div className="card-heading"><div><span className="section-kicker">LOCAL CATALOG</span><h3>Available medications</h3></div><span className="catalog-total">{names.length} entries</span></div><div className="general-med-list">{names.slice(0, 12).map((name) => <button key={name} onClick={() => { setQuery(name); void searchName(name); }}><span className="medication-symbol"><Pill size={16} /></span><span>{name}</span><ChevronRight size={15} /></button>)}</div></div>}
    <DrugRequestForm />
  </section>;
}

function MedicationInformation({ result }: { result: { name: string; record?: DrugRecord; catalog?: Record<string, unknown> } }) {
  const record = result.record || {}; const catalog = result.catalog || {};
  return <article className="medication-info-result"><div className="med-info-head"><div className="medication-symbol"><Pill size={21} /></div><div><span className="section-kicker">LOCAL MEDICATION RECORD</span><h2>{result.name}</h2><p>{catalog.active_ingredient ? `Active ingredient: ${catalog.active_ingredient}` : 'Active ingredient not available in this dataset.'}</p></div><RiskBadge level="Information only" /></div><div className="med-info-warning"><ShieldAlert size={18} /><div><strong>Available precaution</strong><p>{String(catalog.warning || record.warning || 'No warning text is available in this local record.')}</p></div></div><div className="med-info-grid"><div><small>Known interactions in local data</small><p>{Array.isArray(record.interactions) && record.interactions.length ? record.interactions.join(', ') : 'No interactions recorded for this entry.'}</p></div><div><small>Catalog usage field</small><p>{String(catalog.usage || 'Not available in the local QR catalog.')}</p></div></div><small className="local-source-note">Source: ph.Aegis local dataset. This is not a substitute for an approved product leaflet or professional advice.</small></article>;
}

function MedicationReviewQueue() {
  const [items, setItems] = useState<MedicationResearch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reviewer, setReviewer] = useState('');
  const [reviewToken, setReviewToken] = useState('');
  const [notes, setNotes] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const refresh = () => {
    setLoading(true); setError('');
    void api<{ items: MedicationResearch[]; message: string }>('/api/medication-research')
      .then((data) => { setItems(data.items); setNotice(data.message); })
      .catch((err) => setError(err instanceof Error ? err.message : 'Review queue unavailable.'))
      .finally(() => setLoading(false));
  };
  useEffect(refresh, []);
  async function review(id: number, action: 'approve' | 'reject') {
    setBusyId(id); setError('');
    try {
      const result = await api<{ status: string; message: string }>(`/api/medication-research/${id}/review`, { method: 'POST', headers: { 'X-Review-Token': reviewToken }, body: JSON.stringify({ action, reviewer, notes }) });
      setNotice(result.message); refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Review action failed.'); }
    finally { setBusyId(null); }
  }
  async function editRecord(event: React.FormEvent<HTMLFormElement>, item: MedicationResearch) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const values = Object.fromEntries(form.entries());
    setBusyId(item.id); setError('');
    try {
      const result = await api<{ message: string }>(`/api/medication-research/${item.id}`, { method: 'PATCH', headers: { 'X-Review-Token': reviewToken }, body: JSON.stringify({ reviewer, record: { name: values.name, active_ingredient: values.active_ingredient, strength: values.strength, dosage_form: values.dosage_form, manufacturer: values.manufacturer, country: values.country, registration_number: values.registration_number }, sources: [{ title: values.source_title, authority: values.source_authority, url: values.source_url, page: values.source_page }] }) });
      setNotice(result.message); refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not edit this request.'); }
    finally { setBusyId(null); }
  }
  return <div className="workspace-content review-queue"><div className="surface-card review-intro"><span className="section-kicker">PENDING MEDICATIONS</span><h2>Professional review queue</h2><p>Unknown QR codes and medication names are saved here. External research is unavailable. A professional can add source-linked identity information, review its source, and explicitly approve it. Approval never creates interaction claims.</p><label>Professional review token<input type="password" autoComplete="off" value={reviewToken} onChange={(event) => setReviewToken(event.target.value)} placeholder="Set PHAEGIS_REVIEW_TOKEN on server" /></label><label>Reviewer name<input value={reviewer} onChange={(event) => setReviewer(event.target.value)} placeholder="Professional reviewer name" /></label><button className="button-secondary" onClick={refresh}>Refresh queue</button></div>
    {notice && <div className="clinical-note"><ShieldAlert size={18} /><p>{notice}</p></div>}{error && <ErrorState message={error} retry={refresh} />}{loading ? <LoadingIndicator label="Loading review requests…" /> : items.length ? items.map((item) => <article className="surface-card review-item" key={item.id}><div className="review-item-head"><div><span className="section-kicker">REQUEST #{item.id} · {item.identifier}</span><h3>{item.submitted_name}</h3></div><RiskBadge level={item.status.replace('_', ' ')} /></div><p><strong>Research state:</strong> {item.research_status} — {item.error_message || 'No external research was run.'}</p><p><strong>Extracted record:</strong> {item.research_status === 'complete' ? 'Professional entered fields; verify the product against the source.' : 'Name only; identity and product details remain unverified.'}</p><p><strong>Source records:</strong> {item.sources.length ? item.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title} ({source.authority}, page {source.page || 'not stated'}) · </a>) : 'None accessed.'}</p><p><strong>Validation notes:</strong> {item.validation_notes.join(' ')}</p>{item.status === 'pending_review' && <><form className="review-edit-form" onSubmit={(event) => void editRecord(event, item)}><div className="form-grid">{(['name','active_ingredient','strength','dosage_form','manufacturer','country','registration_number'] as const).map((field) => <label key={field}>{field.replace('_', ' ')}<input name={field} defaultValue={item.extracted_record[field] || (field === 'name' ? item.submitted_name : '')} required={['name','active_ingredient','strength','dosage_form','manufacturer'].includes(field)} /></label>)}<label>Source title<input name="source_title" defaultValue={item.sources[0]?.title} required /></label><label>Issuing authority<input name="source_authority" defaultValue={item.sources[0]?.authority} required /></label><label>Official source HTTPS URL<input name="source_url" type="url" defaultValue={item.sources[0]?.url} required /></label><label>Page<input name="source_page" defaultValue={item.sources[0]?.page} /></label></div><button className="button-secondary" disabled={busyId === item.id || !reviewer.trim() || !reviewToken.trim()}>Save reviewed identity and source</button></form><label>Review notes<textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></label><div className="review-actions"><button className="button-secondary" disabled={busyId === item.id || !reviewer.trim() || !reviewToken.trim()} onClick={() => void review(item.id, 'reject')}>Reject request</button><button className="button-primary" disabled={busyId === item.id || item.research_status !== 'complete' || !reviewer.trim() || !reviewToken.trim()} onClick={() => void review(item.id, 'approve')}>Approve reviewed record</button></div></>}</article>) : !error && <EmptyState icon={<ClipboardList size={22} />} title="No pending medication requests" detail="Unknown medication submissions will appear here for review." />}
  </div>;
}

function GeneralScanner() {
  const [code, setCode] = useState(''); const [result, setResult] = useState<Record<string, unknown> | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function search(value: string) { setBusy(true); setError(''); setResult(null); try { const data = await api<{ medicine: Record<string, unknown> }>('/api/medicines/lookup', { method: 'POST', body: JSON.stringify({ qr_code: value }) }); setResult(data.medicine); } catch (err) { const message = err instanceof Error ? err.message : 'Could not find that medicine.'; setError(message); if (message === 'Invalid QR Code') { try { const pending = await api<{ message: string }>('/api/medication-research', { method: 'POST', body: JSON.stringify({ identifier: value, name: value }) }); setError(`${message}. ${pending.message}`); } catch { setError(message); } } } finally { setBusy(false); } }
  return <div className="general-scan-grid"><div className="surface-card"><QrScanner onFound={(value) => { setCode(value); void search(value); }} /><form className="manual-qr-form" onSubmit={(e) => { e.preventDefault(); void search(code); }}><label>QR value or medicine ID<input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. MED-001" /></label><button className="button-primary" disabled={busy || !code.trim()}>{busy ? 'Searchingâ€¦' : 'Look up'}<Search size={15} /></button></form>{error && <ErrorState message={error} />}</div><div className="surface-card">{result ? <MedicineDetails medicine={result} /> : <EmptyState icon={<QrCode size={22} />} title="Ready to scan" detail="The scanner looks up codes in the current local medicine catalog." />}</div></div>;
}

function DrugRequestForm() {
  const [open, setOpen] = useState(false); const [status, setStatus] = useState(''); const [busy, setBusy] = useState(false);
  return <section className="drug-request-section"><button className="request-toggle" onClick={() => setOpen(!open)}><span><CircleHelp size={18} />Can't find a medicine?</span>{open ? <X size={17} /> : <Plus size={17} />}</button>{open && <form className="request-form" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setStatus(''); const formElement = e.currentTarget; const form = new FormData(formElement); const body = Object.fromEntries(form.entries()); try { const response = await api<{ message: string }>('/api/drug-request', { method: 'POST', body: JSON.stringify(body) }); setStatus(response.message); formElement.reset(); } catch (err) { setStatus(err instanceof Error ? err.message : 'The request could not be sent.'); } finally { setBusy(false); } }}><div className="form-grid"><label>Medicine name<input name="drug_name" required /></label><label>Active ingredient<input name="active_ingredient" /></label><label>Strength<input name="dosage_strength" /></label><label>Your email (optional)<input type="email" name="user_email" /></label></div><label className="field-block">Additional information<textarea name="usage_notes" rows={2} /></label><button className="button-secondary" disabled={busy}>{busy ? 'Sending…' : 'Send for review'}<ArrowRight size={15} /></button>{status && <p className="request-status">{status}</p>}</form>}</section>;
}

export function SubscriptionUsageDashboard({
  subscription,
  loading = false,
  compact = false,
  onUpgrade,
  onResetUsage,
  language = 'en',
}: {
  subscription: UserSubscription | null;
  loading?: boolean;
  compact?: boolean;
  onUpgrade?: () => void;
  onResetUsage?: () => void;
  language?: Language;
}) {
  const [resetting, setResetting] = useState(false);
  const isExceeded = Boolean(subscription?.is_quota_exceeded);
  const percent = subscription?.percent_used ?? 0;
  const progressClass = isExceeded ? 'progress-danger' : percent >= 75 ? 'progress-warn' : 'progress-safe';

  if (loading && !subscription) {
    return <div className="subscription-dashboard-card"><LoadingIndicator label="Loading subscription details…" /></div>;
  }

  const handleReset = async () => {
    if (!onResetUsage) return;
    setResetting(true);
    try {
      await onResetUsage();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className={`subscription-dashboard-card ${compact ? 'compact-dashboard' : ''}`}>
      <div className="subscription-card-header">
        <div className="subscription-plan-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="subscription-category-tag">
              {subscription?.account_category === 'pharmacist' ? (language === 'ar' ? 'خطة الصيدلي' : 'Pharmacist Plan') : (language === 'ar' ? 'خطة الأفراد' : 'Individual Plan')}
            </span>
            {subscription?.plan_details?.is_recommended && (
              <span className="plan-badge-recommended" style={{ fontSize: '11px', padding: '2px 8px' }}>
                {language === 'ar' ? 'موصى به' : 'Recommended'}
              </span>
            )}
          </div>
          <h3>{subscription?.plan_name || 'Pharmacist Free'}</h3>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="status-pill status-verified">
            <CheckCircle2 size={13} /> {language === 'ar' ? 'اشتراك نشط' : 'Active Subscription'}
          </span>
        </div>
      </div>

      <div className="subscription-usage-section">
        <div className="usage-progress-header">
          <div>
            <strong>{language === 'ar' ? 'الحصة الشهرية للتحليلات' : 'Monthly Analysis Quota'}</strong>
            <small style={{ display: 'block', color: 'var(--text-muted)' }}>
              {subscription
                ? (language === 'ar'
                    ? `تم استخدام ${subscription.used_quota} من ${subscription.monthly_quota} تحليل (${Math.round(percent)}%)`
                    : `${subscription.used_quota} of ${subscription.monthly_quota} analyses used (${Math.round(percent)}%)`)
                : '2 analyses per month'}
            </small>
          </div>
          <span className={`plan-quota-badge ${isExceeded ? 'quota-exceeded' : ''}`}>
            {subscription
              ? (language === 'ar'
                  ? `${subscription.remaining_quota} تحليلات متبقية`
                  : `${subscription.remaining_quota} analyses remaining`)
              : '2 remaining'}
          </span>
        </div>

        <div className="usage-progress-track">
          <div
            className={`usage-progress-fill ${progressClass}`}
            style={{ width: `${Math.min(100, Math.max(3, percent))}%` }}
          />
        </div>
      </div>

      {isExceeded && (
        <div className="quota-limit-banner">
          <AlertOctagon size={24} className="banner-icon-danger" />
          <div className="quota-limit-content">
            <strong>{language === 'ar' ? 'تم استهلاك الحصة الشهرية بالكامل' : 'Monthly Analysis Quota Reached'}</strong>
            <p>
              {language === 'ar'
                ? `لقد استخدمت كافة التحليلات السريرية الـ ${subscription?.monthly_quota} المتاحة ضمن خطة ${subscription?.plan_name} لهذا الشهر. تم إيقاف التحليلات الإضافية مؤقتاً لتجنب أي خصم غير متوقع. قم بالترقية لمواصلة العمل فوراً.`
                : `You have completed all ${subscription?.monthly_quota} clinical analyses included in your ${subscription?.plan_name} plan for this cycle. Additional analysis submissions are temporarily paused. Upgrade your tier to resume analyses immediately.`}
            </p>
            {onUpgrade && (
              <button type="button" className="button-primary small-button" onClick={onUpgrade}>
                {language === 'ar' ? 'ترقية الخطة الآن' : 'Upgrade Plan Now'} <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="subscription-details-grid">
        <div className="sub-metric-box">
          <small>{language === 'ar' ? 'التحليلات المتبقية' : 'Remaining Quota'}</small>
          <strong>{subscription?.remaining_quota ?? 0} <span style={{ fontSize: '12px', fontWeight: 400 }}>{language === 'ar' ? 'تحليل' : 'runs'}</span></strong>
        </div>
        <div className="sub-metric-box">
          <small>{language === 'ar' ? 'تاريخ التجديد الشهري' : 'Monthly Reset Date'}</small>
          <strong>{subscription?.reset_date || 'End of month'}</strong>
        </div>
        <div className="sub-metric-box">
          <small>{language === 'ar' ? 'تاريخ انتهاء الاشتراك' : 'Subscription Renewal'}</small>
          <strong>{subscription?.renewal_date || 'Active'}</strong>
        </div>
        <div className="sub-metric-box">
          <small>{language === 'ar' ? 'دورة الفوترة' : 'Billing Cycle'}</small>
          <strong style={{ textTransform: 'capitalize' }}>
            {subscription?.billing_cycle === 'annual' ? (language === 'ar' ? 'سنوي (بالجنيه)' : 'Annual (EGP)') : (language === 'ar' ? 'شهري (بالجنيه)' : 'Monthly (EGP)')}
          </strong>
        </div>
      </div>

      <div className="subscription-card-footer">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {onUpgrade && (
            <button type="button" className="button-primary small-button" onClick={onUpgrade}>
              <CreditCard size={14} /> {language === 'ar' ? 'ترقية / تغيير الخطة' : 'Upgrade / Change Plan'}
            </button>
          )}
          {onResetUsage && (
            <button
              type="button"
              className="button-secondary small-button"
              onClick={handleReset}
              disabled={resetting}
              title="Reset usage counter to zero for testing and demonstrations"
            >
              <RefreshCw size={13} className={resetting ? 'spin' : ''} />
              {resetting ? (language === 'ar' ? 'جارٍ إعادة التعيين…' : 'Resetting…') : (language === 'ar' ? 'إعادة تعيين الاستهلاك (تجريبي)' : 'Reset Quota (Demo)')}
            </button>
          )}
        </div>
        <small style={{ color: 'var(--text-muted)' }}>
          {language === 'ar' ? 'الأسعار بالجنيه المصري (EGP) · شاملة الضرائب' : 'Billed in Egyptian Pounds (EGP) · Tax included'}
        </small>
      </div>
    </div>
  );
}

function SubscriptionWorkspace({
  subscription,
  loading = false,
  refreshSubscription,
  onNavigateToPricing,
  language = 'en',
}: {
  subscription: UserSubscription | null;
  loading?: boolean;
  refreshSubscription: () => void;
  onNavigateToPricing: () => void;
  language?: Language;
}) {
  const [transactions, setTransactions] = useState<SubscriptionTransaction[]>([]);
  const [txLoading, setTxLoading] = useState(false);
  const [selectedTx, setSelectedTx] = useState<SubscriptionTransaction | null>(null);

  const fetchTransactions = () => {
    setTxLoading(true);
    api<{ transactions: SubscriptionTransaction[] }>('/api/subscription/transactions', {
      headers: { 'X-User-Id': subscription?.user_id || 'pharmacist_user' },
    })
      .then((data) => setTransactions(data.transactions))
      .catch(() => {})
      .finally(() => setTxLoading(false));
  };

  useEffect(() => {
    fetchTransactions();
  }, [subscription?.user_id]);

  const handleResetUsage = async () => {
    await api('/api/subscription/reset-usage', {
      method: 'POST',
      headers: { 'X-User-Id': subscription?.user_id || 'pharmacist_user', 'X-Account-Category': 'pharmacist' },
    });
    refreshSubscription();
  };

  return (
    <div className="workspace-content">
      <SubscriptionUsageDashboard
        subscription={subscription}
        loading={loading}
        onUpgrade={onNavigateToPricing}
        onResetUsage={handleResetUsage}
        language={language}
      />

      <section className="surface-card" style={{ marginTop: '24px' }}>
        <div className="card-heading">
          <div>
            <span className="section-kicker">MODEL ROUTING ARCHITECTURE</span>
            <h3>Intelligent Clinical AI Escalation</h3>
          </div>
          <span className="card-heading-icon green"><BrainCircuit size={17} /></span>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', lineHeight: '1.6', margin: '8px 0 16px' }}>
          ph.Aegis uses transparent tiered AI routing. Routine screenings run instantly on the local, private Qwen 2.5 engine. Complex multi-drug cases dynamically escalate to cloud Gemini models based on your clinical plan tier.
        </p>
        <div className="plan-feature-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          <div style={{ background: 'var(--bg-card, rgba(255,255,255,0.03))', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color, rgba(255,255,255,0.08))' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }} />
              Tier 1: Local Qwen 2.5 Engine
            </strong>
            <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
              Included in all plans. Instant on-device screening with 0 cloud latency and complete data privacy.
            </p>
          </div>
          <div style={{ background: 'var(--bg-card, rgba(255,255,255,0.03))', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color, rgba(255,255,255,0.08))' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#38bdf8' }} />
              Tier 2: Gemini Flash Escalation
            </strong>
            <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
              Active on <strong>Pharmacist Advanced</strong>. High-speed clinical synthesis for multi-drug combinations when deeper cross-referencing is needed.
            </p>
          </div>
          <div style={{ background: 'var(--bg-card, rgba(255,255,255,0.03))', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color, rgba(255,255,255,0.08))' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#a855f7' }} />
              Tier 3: Gemini Pro Escalation
            </strong>
            <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
              Exclusive to <strong>Pharmacist Premium</strong>. Deep clinical reasoning incorporating patient eGFR, hepatic impairment, age, and pregnancy.
            </p>
          </div>
        </div>
      </section>

      <section className="surface-card" style={{ marginTop: '24px' }}>
        <div className="card-heading">
          <div>
            <span className="section-kicker">BILLING & INVOICES</span>
            <h3>Transaction History</h3>
          </div>
          <button className="button-secondary small-button" onClick={fetchTransactions}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {txLoading ? (
          <LoadingIndicator label="Loading transaction records…" />
        ) : !transactions.length ? (
          <EmptyState
            icon={<Receipt size={24} />}
            title="No billing transactions yet"
            detail="Your subscription activations and invoice receipts will appear here."
          />
        ) : (
          <div className="comparison-table-wrapper" style={{ marginTop: '16px' }}>
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Receipt #</th>
                  <th>Plan</th>
                  <th>Billing Cycle</th>
                  <th>Date</th>
                  <th>Amount (EGP)</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.transaction_id}>
                    <td><code>{tx.receipt_number}</code></td>
                    <td><strong>{tx.plan_name || tx.plan_id}</strong></td>
                    <td style={{ textTransform: 'capitalize' }}>{tx.billing_cycle}</td>
                    <td>{new Date(tx.created_at).toLocaleDateString()}</td>
                    <td><strong>EGP {tx.amount_egp.toLocaleString()}</strong></td>
                    <td>
                      <span className={`status-pill ${tx.status === 'completed' ? 'status-verified' : 'status-caution'}`}>
                        {tx.status === 'completed' ? 'Paid' : tx.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="button-link"
                        style={{ fontSize: '12px' }}
                        onClick={() => setSelectedTx(tx)}
                      >
                        <Printer size={13} /> View Invoice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedTx && (
        <div className="checkout-modal-overlay" onClick={() => setSelectedTx(null)}>
          <div className="checkout-modal" onClick={(e) => e.stopPropagation()}>
            <div className="checkout-modal-head">
              <h3>Official Tax Invoice</h3>
              <button className="icon-button" onClick={() => setSelectedTx(null)}><X size={18} /></button>
            </div>
            <div className="checkout-modal-body">
              <div className="invoice-paper">
                <div className="invoice-top">
                  <div>
                    <h3 style={{ margin: 0, color: 'var(--color-primary)' }}>ph.Aegis</h3>
                    <small style={{ color: 'var(--text-muted)' }}>Clinical Decision Support System</small>
                  </div>
                  <div className="invoice-stamp-paid">PAID / مسدد</div>
                </div>
                <div className="invoice-grid">
                  <div><small>Receipt Number</small><strong>{selectedTx.receipt_number}</strong></div>
                  <div><small>Date & Time</small><strong>{new Date(selectedTx.created_at).toLocaleString()}</strong></div>
                  <div><small>Customer ID</small><strong>{selectedTx.user_id}</strong></div>
                  <div><small>Plan</small><strong>{selectedTx.plan_name || selectedTx.plan_id}</strong></div>
                  <div><small>Billing Cycle</small><strong style={{ textTransform: 'capitalize' }}>{selectedTx.billing_cycle}</strong></div>
                  <div><small>Payment Method</small><strong style={{ textTransform: 'capitalize' }}>{selectedTx.payment_method}</strong></div>
                </div>
                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '16px', fontWeight: 600 }}>Total Paid</span>
                  <span style={{ fontSize: '22px', fontWeight: 700, color: '#10b981' }}>EGP {selectedTx.amount_egp.toLocaleString()}</span>
                </div>
                <small style={{ display: 'block', marginTop: '16px', color: 'var(--text-muted)', fontSize: '11px', textAlign: 'center' }}>
                  ph.Aegis Health Technologies Egypt · Commercial Registry #482910 · Tax ID: 629-104-582
                </small>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button className="button-secondary" onClick={() => window.print()}><Printer size={15} /> Print / Save PDF</button>
                <button className="button-primary" onClick={() => setSelectedTx(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CheckoutModal({
  plan,
  billingCycle,
  onClose,
  onSuccess,
  language = 'en',
}: {
  plan: SubscriptionPlan;
  billingCycle: 'monthly' | 'annual';
  onClose: () => void;
  onSuccess: (sub: UserSubscription, tx: SubscriptionTransaction) => void;
  language?: Language;
}) {
  const [method, setMethod] = useState<'card' | 'wallet' | 'fawry'>('card');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedTx, setCompletedTx] = useState<SubscriptionTransaction | null>(null);
  const [completedSub, setCompletedSub] = useState<UserSubscription | null>(null);

  // Form states
  const [cardNumber, setCardNumber] = useState('4111 2222 3333 4444');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('888');
  const [cardName, setCardName] = useState('Dr. Ahmed Mahmoud');
  const [walletPhone, setWalletPhone] = useState('01012345678');

  const price = billingCycle === 'annual' ? plan.price_annual : plan.price_monthly;
  const isFree = price === 0;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const checkoutRes = await api<{
        status: string;
        checkout_token: string;
        transaction: SubscriptionTransaction;
      }>('/api/subscription/checkout', {
        method: 'POST',
        headers: {
          'X-User-Id': plan.category === 'pharmacist' ? 'pharmacist_user' : 'individual_user',
          'X-Account-Category': plan.category,
        },
        body: JSON.stringify({
          plan_id: plan.id,
          billing_cycle: billingCycle,
          payment_method: isFree ? 'free' : method,
        }),
      });

      const verifyRes = await api<{
        status: string;
        subscription: UserSubscription;
        transaction: SubscriptionTransaction;
      }>('/api/subscription/verify', {
        method: 'POST',
        headers: {
          'X-User-Id': plan.category === 'pharmacist' ? 'pharmacist_user' : 'individual_user',
          'X-Account-Category': plan.category,
        },
        body: JSON.stringify({
          transaction_id: checkoutRes.transaction.transaction_id,
          checkout_token: checkoutRes.checkout_token,
          payment_payload: {
            method: isFree ? 'free' : method,
            phone: walletPhone,
            card_last4: cardNumber.slice(-4),
          },
        }),
      });

      setCompletedTx(verifyRes.transaction);
      setCompletedSub(verifyRes.subscription);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment authorization failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="checkout-modal-overlay" onClick={onClose}>
      <div className="checkout-modal" onClick={(e) => e.stopPropagation()}>
        <div className="checkout-modal-head">
          <h3>
            {completedTx
              ? (language === 'ar' ? 'تم الدفع بنجاح واشتراكك نشط' : 'Subscription Activated & Verified')
              : (language === 'ar' ? `تأكيد الاشتراك: ${plan.name}` : `Activate Subscription: ${plan.name}`)}
          </h3>
          <button className="icon-button" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="checkout-modal-body">
          {completedTx && completedSub ? (
            <div>
              <div style={{ textAlign: 'center', margin: '8px 0 20px' }}>
                <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                  <CheckCircle2 size={32} />
                </div>
                <h4 style={{ margin: 0, fontSize: '18px' }}>
                  {language === 'ar' ? 'تمت المعاملة بنجاح' : 'Payment Successfully Processed'}
                </h4>
                <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '14px' }}>
                  {language === 'ar'
                    ? `أنت الآن على خطة ${completedSub.plan_name} مع ${completedSub.monthly_quota} تحليل سريري شهرياً.`
                    : `Your ${completedSub.plan_name} plan is now active with ${completedSub.monthly_quota} monthly analyses.`}
                </p>
              </div>

              <div className="invoice-paper">
                <div className="invoice-top">
                  <div>
                    <h3 style={{ margin: 0, color: 'var(--color-primary)' }}>ph.Aegis</h3>
                    <small style={{ color: 'var(--text-muted)' }}>Official Clinical Tax Invoice / فاتورة ضريبية رسمية</small>
                  </div>
                  <div className="invoice-stamp-paid">PAID / مسدد</div>
                </div>

                <div className="invoice-grid">
                  <div>
                    <small>Receipt Number</small>
                    <strong>{completedTx.receipt_number}</strong>
                  </div>
                  <div>
                    <small>Date & Time</small>
                    <strong>{new Date(completedTx.created_at).toLocaleString()}</strong>
                  </div>
                  <div>
                    <small>Customer Account</small>
                    <strong>{completedTx.user_id}</strong>
                  </div>
                  <div>
                    <small>Plan Tier</small>
                    <strong>{plan.name}</strong>
                  </div>
                  <div>
                    <small>Billing Cycle</small>
                    <strong style={{ textTransform: 'capitalize' }}>{billingCycle}</strong>
                  </div>
                  <div>
                    <small>Payment Method</small>
                    <strong style={{ textTransform: 'capitalize' }}>{isFree ? 'Free Tier' : method}</strong>
                  </div>
                </div>

                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '16px', fontWeight: 600 }}>Total Billed</span>
                  <span style={{ fontSize: '24px', fontWeight: 700, color: '#10b981' }}>
                    EGP {completedTx.amount_egp.toLocaleString()}
                  </span>
                </div>

                <small style={{ display: 'block', marginTop: '16px', color: 'var(--text-muted)', fontSize: '11px', textAlign: 'center' }}>
                  ph.Aegis Health Technologies Egypt · Commercial Registry #482910 · Tax ID: 629-104-582
                </small>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="button-secondary" onClick={() => window.print()}>
                  <Printer size={15} /> Print / Save Invoice
                </button>
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => onSuccess(completedSub, completedTx)}
                >
                  Go to Workspace <ArrowRight size={15} />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckout}>
              <div className="checkout-plan-summary">
                <div className="checkout-summary-row">
                  <span>Plan</span>
                  <strong>{plan.name}</strong>
                </div>
                <div className="checkout-summary-row">
                  <span>Billing Period</span>
                  <strong style={{ textTransform: 'capitalize' }}>{billingCycle}</strong>
                </div>
                <div className="checkout-summary-row">
                  <span>Monthly Quota</span>
                  <strong>{plan.monthly_quota} analyses / month</strong>
                </div>
                <div className="checkout-summary-total">
                  <span>Total Due Today</span>
                  <strong>EGP {price.toLocaleString()}</strong>
                </div>
              </div>

              {isFree ? (
                <div style={{ background: 'var(--bg-card, rgba(255,255,255,0.03))', padding: '16px', borderRadius: '8px', margin: '20px 0', border: '1px solid var(--border-color)' }}>
                  <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)' }}>
                    This plan is 100% free with no payment method required. Click activate to start using ph.Aegis immediately.
                  </p>
                </div>
              ) : (
                <div style={{ marginTop: '20px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', fontWeight: 600 }}>
                    Select Egyptian Payment Method
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '16px' }}>
                    <button
                      type="button"
                      className={`payment-method-chip ${method === 'card' ? 'selected' : ''}`}
                      onClick={() => setMethod('card')}
                      style={{ padding: '12px 8px', borderRadius: '8px', border: method === 'card' ? '2px solid #38bdf8' : '1px solid var(--border-color)', background: method === 'card' ? 'rgba(56, 189, 248, 0.08)' : 'transparent', textAlign: 'center', cursor: 'pointer' }}
                    >
                      <CreditCard size={18} style={{ margin: '0 auto 4px', display: 'block' }} />
                      <strong style={{ fontSize: '12px', display: 'block' }}>Cards / Meeza</strong>
                      <small style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Visa / MC / ميزة</small>
                    </button>
                    <button
                      type="button"
                      className={`payment-method-chip ${method === 'wallet' ? 'selected' : ''}`}
                      onClick={() => setMethod('wallet')}
                      style={{ padding: '12px 8px', borderRadius: '8px', border: method === 'wallet' ? '2px solid #38bdf8' : '1px solid var(--border-color)', background: method === 'wallet' ? 'rgba(56, 189, 248, 0.08)' : 'transparent', textAlign: 'center', cursor: 'pointer' }}
                    >
                      <QrCode size={18} style={{ margin: '0 auto 4px', display: 'block' }} />
                      <strong style={{ fontSize: '12px', display: 'block' }}>Mobile Wallet</strong>
                      <small style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Vodafone / InstaPay</small>
                    </button>
                    <button
                      type="button"
                      className={`payment-method-chip ${method === 'fawry' ? 'selected' : ''}`}
                      onClick={() => setMethod('fawry')}
                      style={{ padding: '12px 8px', borderRadius: '8px', border: method === 'fawry' ? '2px solid #38bdf8' : '1px solid var(--border-color)', background: method === 'fawry' ? 'rgba(56, 189, 248, 0.08)' : 'transparent', textAlign: 'center', cursor: 'pointer' }}
                    >
                      <Receipt size={18} style={{ margin: '0 auto 4px', display: 'block' }} />
                      <strong style={{ fontSize: '12px', display: 'block' }}>Fawry Pay</strong>
                      <small style={{ fontSize: '10px', color: 'var(--text-muted)' }}>فوري كود دفع</small>
                    </button>
                  </div>

                  {method === 'card' && (
                    <div className="form-grid" style={{ gap: '12px' }}>
                      <label style={{ gridColumn: '1 / -1' }}>
                        Cardholder Name
                        <input value={cardName} onChange={(e) => setCardName(e.target.value)} required />
                      </label>
                      <label style={{ gridColumn: '1 / -1' }}>
                        Card Number (Meeza / Visa / Mastercard)
                        <input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} required />
                      </label>
                      <label>
                        Expiry (MM/YY)
                        <input value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)} required placeholder="MM/YY" />
                      </label>
                      <label>
                        CVV
                        <input value={cardCvv} onChange={(e) => setCardCvv(e.target.value)} required maxLength={4} />
                      </label>
                    </div>
                  )}

                  {method === 'wallet' && (
                    <div className="form-grid" style={{ gap: '12px' }}>
                      <label style={{ gridColumn: '1 / -1' }}>
                        Egyptian Mobile Wallet Number (Vodafone Cash, Orange, Etisalat, InstaPay)
                        <input value={walletPhone} onChange={(e) => setWalletPhone(e.target.value)} required placeholder="010xxxxxxxx" />
                      </label>
                      <small style={{ gridColumn: '1 / -1', color: 'var(--text-muted)' }}>
                        You will receive an authorization prompt or OTP on your mobile wallet app.
                      </small>
                    </div>
                  )}

                  {method === 'fawry' && (
                    <div style={{ background: 'var(--bg-card, rgba(255,255,255,0.03))', padding: '16px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                      <strong>Fawry Reference Code</strong>
                      <p style={{ margin: '4px 0 12px', fontSize: '13px', color: 'var(--text-muted)' }}>
                        A Fawry payment reference code will be generated. You can pay at any Fawry retail terminal or through myFawry app.
                      </p>
                      <div style={{ fontSize: '18px', fontWeight: 700, letterSpacing: '2px', color: '#f59e0b', background: 'rgba(245, 158, 11, 0.1)', padding: '10px', borderRadius: '6px', textAlign: 'center' }}>
                        984 219 042
                      </div>
                    </div>
                  )}
                </div>
              )}

              {error && <ErrorState message={error} />}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="button-secondary" onClick={onClose} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="button-primary" disabled={submitting}>
                  {submitting ? (
                    <><span className="button-spinner" /> Processing…</>
                  ) : isFree ? (
                    'Activate Free Plan'
                  ) : (
                    `Pay EGP ${price.toLocaleString()} & Activate`
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function PricingPage({ language, setLanguage }: { language: Language; setLanguage: (v: Language) => void }) {
  const navigate = useNavigate();
  const [category, setCategory] = useState<'pharmacist' | 'individual'>('pharmacist');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [currentSub, setCurrentSub] = useState<UserSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] = useState<SubscriptionPlan | null>(null);

  const refreshData = () => {
    setLoading(true);
    Promise.allSettled([
      api<{ plans: SubscriptionPlan[] | Record<string, SubscriptionPlan>; plans_list?: SubscriptionPlan[] }>('/api/subscription/plans'),
      api<UserSubscription>('/api/subscription/current', {
        headers: {
          'X-User-Id': category === 'pharmacist' ? 'pharmacist_user' : 'individual_user',
          'X-Account-Category': category,
        },
      }),
    ]).then(([plansRes, subRes]) => {
      if (plansRes.status === 'fulfilled') {
        const val = plansRes.value;
        const raw = val.plans_list || val.plans;
        const list: SubscriptionPlan[] = Array.isArray(raw) ? raw : (Object.values(raw || {}) as SubscriptionPlan[]);
        setPlans(list);
      }
      if (subRes.status === 'fulfilled') setCurrentSub(subRes.value);
      setLoading(false);
    });
  };

  useEffect(() => {
    refreshData();
  }, [category]);

  const filteredPlans = useMemo<SubscriptionPlan[]>(() => {
    const list: SubscriptionPlan[] = Array.isArray(plans) ? plans : (Object.values(plans || {}) as SubscriptionPlan[]);
    return list.filter((p: SubscriptionPlan) => p && p.category === category);
  }, [plans, category]);

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (currentSub?.plan_id === plan.id) return;
    setSelectedPlanForCheckout(plan);
  };

  return (
    <div className="pricing-page">
      <header className="site-nav">
        <div className="nav-inner">
          <Brand />
          <nav className="main-links">
            <Link to="/">{language === 'ar' ? 'الرئيسية' : 'Home'}</Link>
            <Link to="/professionals">{language === 'ar' ? 'مساحة الممارسين' : 'Clinical Workspace'}</Link>
            <Link to="/general">{language === 'ar' ? 'المساعد الشخصي' : 'Personal Assistant'}</Link>
          </nav>
          <div className="nav-actions">
            <LanguageSwitch language={language} setLanguage={setLanguage} />
            <button className="button-secondary" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} /> {language === 'ar' ? 'رجوع' : 'Back'}
            </button>
          </div>
        </div>
      </header>

      <main className="pricing-hero">
        <div className="pricing-hero-shell">
          <span className="eyebrow">
            <span className="eyebrow-dot" />
            {language === 'ar' ? 'خطط الأسعار والاشتراكات السريرية' : 'TRANSPARENT EGYPTIAN PRICING'}
          </span>
          <h1>
            {language === 'ar' ? (
              <>خطط اشتراك مصممة<br /><em>للصيادلة والأفراد في مصر.</em></>
            ) : (
              <>Tailored clinical intelligence.<br /><em>Transparent pricing in EGP.</em></>
            )}
          </h1>
          <p>
            {language === 'ar'
              ? 'اختر الخطة المناسبة لعيادتك، صيدليتك، أو استخدامك الشخصي. أسعار واضحة بالجنيه المصري دون أي رسوم خفية.'
              : 'Empowering healthcare professionals and individuals with tiered clinical intelligence, verified interaction data, and RAG medical evidence.'}
          </p>

          {/* Customer Category Tabs */}
          <div className="pricing-category-tabs">
            <button
              className={`category-tab-btn ${category === 'pharmacist' ? 'active' : ''}`}
              onClick={() => setCategory('pharmacist')}
            >
              <BriefcaseMedical size={18} />
              <span>{language === 'ar' ? 'الأطباء والصيادلة' : 'Pharmacists & Clinicians'}</span>
            </button>
            <button
              className={`category-tab-btn ${category === 'individual' ? 'active' : ''}`}
              onClick={() => setCategory('individual')}
            >
              <Users size={18} />
              <span>{language === 'ar' ? 'الأفراد والعائلات' : 'Individuals & Patients'}</span>
            </button>
          </div>

          {/* Monthly / Annual Billing Toggle */}
          <div className="billing-toggle-container">
            <span style={{ fontSize: '14px', color: billingCycle === 'monthly' ? 'var(--text-main)' : 'var(--text-muted)' }}>
              {language === 'ar' ? 'فوترة شهرية' : 'Monthly Billing'}
            </span>
            <div className="billing-toggle-pill">
              <button
                type="button"
                className={`billing-toggle-btn ${billingCycle === 'monthly' ? 'active' : ''}`}
                onClick={() => setBillingCycle('monthly')}
              >
                {language === 'ar' ? 'شهري' : 'Monthly'}
              </button>
              <button
                type="button"
                className={`billing-toggle-btn ${billingCycle === 'annual' ? 'active' : ''}`}
                onClick={() => setBillingCycle('annual')}
              >
                {language === 'ar' ? 'سنوي' : 'Annual'}
              </button>
            </div>
            <span style={{ fontSize: '14px', color: billingCycle === 'annual' ? 'var(--text-main)' : 'var(--text-muted)' }}>
              {language === 'ar' ? 'فوترة سنوية' : 'Annual Billing'}
            </span>
            <span className="annual-discount-pill">
              {language === 'ar' ? 'وفر 17% (شهران مجاناً)' : 'Save ~17% (2 Months Free)'}
            </span>
          </div>
        </div>

        {/* Pricing Plan Cards Grid */}
        <div className="pricing-section">
          {loading ? (
            <LoadingIndicator label="Loading subscription plans…" />
          ) : (
            <div className="pricing-grid">
              {filteredPlans.map((plan) => {
                const isCurrent = currentSub?.plan_id === plan.id;
                const isRecommended = plan.is_recommended;
                const isPremium = plan.id === 'pharmacist_premium';
                const price = billingCycle === 'annual' ? plan.price_annual : plan.price_monthly;
                const monthlyEq = billingCycle === 'annual' ? Math.round(plan.price_annual / 12) : plan.price_monthly;

                return (
                  <article
                    key={plan.id}
                    className={`pricing-plan-card ${isRecommended ? 'recommended' : ''} ${isPremium ? 'premium-tier' : ''}`}
                  >
                    {isRecommended && (
                      <div className="plan-badge-recommended">
                        {category === 'pharmacist' ? 'Recommended for Pharmacists' : 'Recommended for Individuals'}
                      </div>
                    )}
                    {isPremium && (
                      <div className="plan-badge-recommended" style={{ background: '#a855f7' }}>
                        Maximum Intelligence Tier
                      </div>
                    )}

                    <div className="plan-card-head">
                      <h3>{plan.name}</h3>
                      <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                        {plan.id === 'individual_free' && 'Essential personal interaction check for 1 case per month.'}
                        {plan.id === 'individual_pro' && 'Expanded medication safety for individuals managing chronic regimens.'}
                        {plan.id === 'pharmacist_free' && 'Entry-level screening for community pharmacy counter inquiries.'}
                        {plan.id === 'pharmacist_advanced' && 'Comprehensive clinical review for practicing pharmacists & outpatient clinics.'}
                        {plan.id === 'pharmacist_premium' && 'Deep clinical decision support with organ-specific factor evaluation.'}
                      </p>
                    </div>

                    <div className="plan-price-block">
                      <div className="plan-price-main">
                        <span className="price-currency">EGP</span>
                        <span className="price-number">{price.toLocaleString()}</span>
                        <span className="price-period">/ {billingCycle === 'annual' ? 'year' : 'month'}</span>
                      </div>
                      {billingCycle === 'annual' && price > 0 && (
                        <small className="price-annual-note">
                          Equivalent to EGP {monthlyEq.toLocaleString()} / month (billed annually)
                        </small>
                      )}
                    </div>

                    <div className="plan-quota-badge">
                      <strong>{plan.monthly_quota}</strong> AI {plan.monthly_quota === 1 ? 'analysis' : 'analyses'} per month
                    </div>

                    <ul className="plan-feature-list">
                      {plan.features.map((feat, idx) => (
                        <li key={idx}>
                          <Check size={16} className="feature-check" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="plan-cta-wrapper">
                      <button
                        type="button"
                        className={`plan-cta-btn ${isRecommended || isPremium ? 'button-primary' : 'button-secondary'}`}
                        disabled={isCurrent}
                        onClick={() => handleSelectPlan(plan)}
                      >
                        {isCurrent ? (
                          <>
                            <CheckCircle2 size={16} /> Current Plan
                          </>
                        ) : (
                          <>
                            {plan.cta} <ArrowRight size={15} />
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* AI Routing Transparency Notice */}
        <div style={{ maxWidth: '1100px', margin: '48px auto 0', padding: '0 20px' }}>
          <div className="surface-card" style={{ padding: '24px 32px' }}>
            <div className="card-heading">
              <div>
                <span className="section-kicker">CLINICAL AI ARCHITECTURE</span>
                <h3 style={{ fontSize: '20px' }}>Transparent AI Model Routing</h3>
              </div>
              <span className="card-heading-icon green"><BrainCircuit size={20} /></span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '14px', lineHeight: '1.6', margin: '12px 0 20px' }}>
              ph.Aegis ensures medical rigor and patient privacy through disciplined hybrid architecture. We never make false claims of invoking costly cloud models for simple lookups.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
              <div style={{ padding: '16px', borderRadius: '8px', background: 'var(--bg-card, rgba(255,255,255,0.03))', border: '1px solid var(--border-color)' }}>
                <strong style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldCheck size={18} /> On-Device Qwen 2.5
                </strong>
                <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                  All routine pairwise interactions and basic drug-food checks run through local Qwen 2.5 with zero cloud latency and total local privacy.
                </p>
              </div>
              <div style={{ padding: '16px', borderRadius: '8px', background: 'var(--bg-card, rgba(255,255,255,0.03))', border: '1px solid var(--border-color)' }}>
                <strong style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={18} /> Google Gemini Flash Escalation
                </strong>
                <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                  Included in <strong>Pharmacist Advanced</strong>. Selectively invoked when multi-drug combinations require deep pharmacological mechanism synthesis.
                </p>
              </div>
              <div style={{ padding: '16px', borderRadius: '8px', background: 'var(--bg-card, rgba(255,255,255,0.03))', border: '1px solid var(--border-color)' }}>
                <strong style={{ color: '#a855f7', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BrainCircuit size={18} /> Google Gemini Pro Escalation
                </strong>
                <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
                  Exclusive to <strong>Pharmacist Premium</strong>. Triggered for complex clinical cases with renal impairment (eGFR), hepatic failure, or pregnancy risks.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 5-Plan Comprehensive Feature Comparison Table */}
        <div style={{ maxWidth: '1100px', margin: '48px auto 64px', padding: '0 20px' }}>
          <div className="card-heading" style={{ marginBottom: '20px' }}>
            <div>
              <span className="section-kicker">DETAILED COMPARISON</span>
              <h2 style={{ fontSize: '24px' }}>Compare All 5 Plans</h2>
            </div>
          </div>

          <div className="comparison-table-wrapper">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th style={{ width: '22%' }}>Feature / Capability</th>
                  <th>Individual Free</th>
                  <th style={{ background: 'rgba(56, 189, 248, 0.08)' }}>Individual Pro</th>
                  <th>Pharmacist Free</th>
                  <th style={{ background: 'rgba(56, 189, 248, 0.08)' }}>Pharmacist Advanced</th>
                  <th style={{ background: 'rgba(168, 85, 247, 0.12)' }}>Pharmacist Premium</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Target Audience</strong></td>
                  <td>Individuals & Families</td>
                  <td>Health-conscious individuals</td>
                  <td>Community Pharmacists</td>
                  <td>Practicing Pharmacists & Clinics</td>
                  <td>Clinical Pharmacists & Consultants</td>
                </tr>
                <tr>
                  <td><strong>Monthly Price</strong></td>
                  <td>EGP 0</td>
                  <td>EGP 199 / mo</td>
                  <td>EGP 0</td>
                  <td>EGP 699 / mo</td>
                  <td>EGP 1,299 / mo</td>
                </tr>
                <tr>
                  <td><strong>Annual Price</strong></td>
                  <td>EGP 0</td>
                  <td>EGP 1,990 / yr</td>
                  <td>EGP 0</td>
                  <td>EGP 6,990 / yr</td>
                  <td>EGP 12,990 / yr</td>
                </tr>
                <tr>
                  <td><strong>Monthly AI Analyses</strong></td>
                  <td><strong>1 analysis</strong></td>
                  <td><strong>10 analyses</strong></td>
                  <td><strong>2 analyses</strong></td>
                  <td><strong>40 analyses</strong></td>
                  <td><strong>100 analyses</strong></td>
                </tr>
                <tr>
                  <td><strong>Drug–Drug Interactions</strong></td>
                  <td>Basic Pairwise</td>
                  <td>Detailed Pairwise</td>
                  <td>Basic Severity</td>
                  <td>Multi-Drug Combinations</td>
                  <td>Complex Multi-Drug Regimens</td>
                </tr>
                <tr>
                  <td><strong>Drug–Food Interactions</strong></td>
                  <td>Basic common foods</td>
                  <td>Detailed (8 food groups)</td>
                  <td>Basic food alerts</td>
                  <td>Comprehensive Food & Beverage</td>
                  <td>Comprehensive + Meal Timing</td>
                </tr>
                <tr>
                  <td><strong>Clinical Recommendations</strong></td>
                  <td>Basic Safety Guidance</td>
                  <td>Detailed Patient Advice</td>
                  <td>Basic Clinical Alerts</td>
                  <td>Practical Pharmacist Actions</td>
                  <td>Advanced Clinical Interventions</td>
                </tr>
                <tr>
                  <td><strong>Scientific References</strong></td>
                  <td><X size={15} color="var(--text-muted)" /></td>
                  <td><Check size={16} color="#10b981" /> Verified References</td>
                  <td>Limited Citations</td>
                  <td><Check size={16} color="#10b981" /> Full Citations & Links</td>
                  <td><Check size={16} color="#10b981" /> Full Evidence & Guideline Mapping</td>
                </tr>
                <tr>
                  <td><strong>Patient-Specific Factors</strong></td>
                  <td><X size={15} color="var(--text-muted)" /></td>
                  <td>Basic Notes</td>
                  <td><X size={15} color="var(--text-muted)" /></td>
                  <td>Standard Clinical Profile</td>
                  <td><Check size={16} color="#10b981" /> eGFR, Liver, Age, Pregnancy</td>
                </tr>
                <tr>
                  <td><strong>AI Model Escalation</strong></td>
                  <td>Local Qwen 2.5</td>
                  <td>Qwen + Gemini Cloud (as needed)</td>
                  <td>Local Qwen 2.5</td>
                  <td>Qwen + Gemini Flash Escalation</td>
                  <td>Qwen + Gemini Pro Escalation</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {selectedPlanForCheckout && (
        <CheckoutModal
          plan={selectedPlanForCheckout}
          billingCycle={billingCycle}
          onClose={() => setSelectedPlanForCheckout(null)}
          onSuccess={(sub) => {
            setCurrentSub(sub);
            setSelectedPlanForCheckout(null);
            if (sub.account_category === 'pharmacist') {
              navigate('/professionals');
            } else {
              navigate('/general');
            }
          }}
          language={language}
        />
      )}
    </div>
  );
}
