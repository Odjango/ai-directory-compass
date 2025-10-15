import React, { useState, useEffect, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, query, onSnapshot, setLogLevel } from 'firebase/firestore'; // Import setLogLevel

// --- Gemini API Constants ---
const GEMINI_MODEL = "gemini-2.5-flash-preview-05-20";
const API_KEY = ""; // Kept empty as per instructions
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${API_KEY}`;


// --- Global Variables (Provided by Deployment Environment) ---
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// --- User-Centric Category Definitions ---
const CATEGORIES = [
  { value: 'All', labelKey: 'filterAll' },
  { value: 'Text & Chat', labelKey: 'filterText' },
  { value: 'Visual Creation', labelKey: 'filterImage' },
  { value: 'Software Development', labelKey: 'filterCode' },
  { value: 'Automation & Workflow', labelKey: 'filterProductivity' },
  { value: 'Audio & Music', labelKey: 'filterAudio' },
  { value: 'Science & Research', labelKey: 'filterScience' },
  { value: '3D Modeling & Gaming', labelKey: 'filter3D' },
];


// --- Translation Data for Static UI Text ---
const TRANSLATIONS = {
  en: {
    headerTitle: "Global AI Compass",
    headerSubtitle: "Discover the latest tools by what you want to create or study.",
    searchPlaceholder: "Search for a tool name or specific benefit...",
    filterAll: "All Fields",
    filterText: "Text & Chat",
    filterImage: "Visual Creation (Image/Video)",
    filterCode: "Software Development",
    filterProductivity: "Automation & Workflow",
    filterAudio: "Audio & Music Generation",
    filterScience: "Science & Data Research",
    filter3D: "3D Modeling & Gaming",
    noResultsTitle: "No tools found matching your criteria.",
    noResultsSubtitle: "Try adjusting your category or search settings.",
    benefitsHeader: "Why Use It (Benefits)",
    howToUseHeader: "How to Use It Simply",
    categoryHeader: "Field",
    viewDetails: "View Tool",
    loading: "Loading AI Directory...",
    error: "Error connecting to directory.",
    // Gemini Feature Translations
    brainstormBtn: "✨ Brainstorm Uses",
    brainstormHeader: "Creative Use Cases (Powered by Gemini)",
    brainstormLoading: "Gemini is generating ideas...",
    brainstormError: "Failed to brainstorm uses. Please try again."
  },
  es: {
    headerTitle: "Brújula Global de IA",
    headerSubtitle: "Descubre las últimas herramientas según lo que quieras crear o estudiar.",
    searchPlaceholder: "Buscar un nombre de herramienta o beneficio específico...",
    filterAll: "Todos los Campos",
    filterText: "Texto y Chat",
    filterImage: "Creación Visual (Imagen/Video)",
    filterCode: "Desarrollo de Software",
    filterProductivity: "Automatización y Flujo",
    filterAudio: "Generación de Audio y Música",
    filterScience: "Ciencia e Investigación de Datos",
    filter3D: "Modelado 3D y Juegos",
    noResultsTitle: "No se encontraron herramientas que coincidan con tus criterios.",
    noResultsSubtitle: "Intenta ajustar tu categoría o configuración de búsqueda.",
    benefitsHeader: "Por qué Usarlo (Beneficios)",
    howToUseHeader: "Cómo Usarlo de Forma Sencilla",
    categoryHeader: "Campo",
    viewDetails: "Ver Herramienta",
    loading: "Cargando Directorio de IA...",
    error: "Error al conectar con el directorio.",
    // Gemini Feature Translations
    brainstormBtn: "✨ Ideas de Uso",
    brainstormHeader: "Casos de Uso Creativos (Impulsados por Gemini)",
    brainstormLoading: "Gemini está generando ideas...",
    brainstormError: "No se pudieron generar ideas de uso. Por favor, inténtalo de nuevo."
  },
  fr: {
    headerTitle: "Boussole Mondiale de l'IA",
    headerSubtitle: "Découvrez les derniers outils selon ce que vous souhaitez créer ou étudier.",
    searchPlaceholder: "Rechercher un nom d'outil ou un avantage spécifique...",
    filterAll: "Tous les Domaines",
    filterText: "Texte et Chat",
    filterImage: "Création Visuelle (Image/Vidéo)",
    filterCode: "Développement Logiciel",
    filterProductivity: "Automatisation et Flux",
    filterAudio: "Génération Audio et Musique",
    filterScience: "Science et Recherche de Données",
    filter3D: "Modélisation 3D et Jeux",
    noResultsTitle: "Aucun outil trouvé correspondant à vos critères.",
    noResultsSubtitle: "Essayez d'ajuster votre catégorie ou vos paramètres de recherche.",
    benefitsHeader: "Pourquoi l'Utiliser (Avantages)",
    howToUseHeader: "Comment l'Utiliser Simplement",
    categoryHeader: "Domaine",
    viewDetails: "Voir l'Outil",
    loading: "Chargement du répertoire IA...",
    error: "Erreur de connexion au répertoire.",
    // Gemini Feature Translations
    brainstormBtn: "✨ Idées d'Utilisation",
    brainstormHeader: "Cas d'Utilisation Créatifs (Propulsé par Gemini)",
    brainstormLoading: "Gemini génère des idées...",
    brainstormError: "Échec de la génération des idées d'utilisation. Veuillez réessayer."
  },
  ar: {
    headerTitle: "بوصلة الذكاء الاصطناعي العالمية",
    headerSubtitle: "اكتشف أحدث الأدوات حسب ما تريد إنشاءه أو دراسته.",
    searchPlaceholder: "ابحث عن اسم أداة أو فائدة محددة...",
    filterAll: "جميع المجالات",
    filterText: "النص والدردشة",
    filterImage: "الإنشاء المرئي (صورة/فيديو)",
    filterCode: "تطوير البرمجيات",
    filterProductivity: "الأتمتة وسير العمل",
    filterAudio: "توليد الصوت والموسيقى",
    filterScience: "العلوم وأبحاث البيانات",
    filter3D: "النمذجة ثلاثية الأبعاد والألعاب",
    noResultsTitle: "لم يتم العثور على أدوات مطابقة للمعايير الخاصة بك.",
    noResultsSubtitle: "حاول تعديل الفئة أو إعدادات البحث.",
    benefitsHeader: "لماذا تستخدمه (الفوائد)",
    howToUseHeader: "كيفية استخدامه ببساطة",
    categoryHeader: "المجال",
    viewDetails: "عرض الأداة",
    loading: "جار تحميل دليل الذكاء الاصطناعي...",
    error: "خطأ في الاتصال بالدليل.",
    // Gemini Feature Translations
    brainstormBtn: "✨ أفكار استخدام",
    brainstormHeader: "حالات استخدام إبداعية (مدعومة من Gemini)",
    brainstormLoading: "Gemini يولد الأفكار...",
    brainstormError: "فشل في توليد أفكار الاستخدام. يرجى المحاولة مرة أخرى."
  }
};

// --- Lucide Icons (Inline SVGs for a modern look) ---
const ZapIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
);
const LightbulbIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 14c.2-1 .9-1.5 1.5-2-.6-.5-1.4-1-1.5-2.2.3-1.1.8-1.7 1.2-2.3 0-.1.3-.4.5-.7L22 4"/><path d="M10 2c-.1.3-.3.6-.5.7-1.4 2.1-1.4 5.3 0 7.4.2.3.4.6.5.7l1.5 2.2c-.3.8-.5 1.6-.5 2.4-3 0-5 2-5 5v1h11v-1c0-3-2-5-5-5-1.7 0-3-.7-3.6-1.5L9 14.8c-.2.3-.4.6-.5.7zM12 2v2"/><path d="M12 22v-1"/></svg>
);
const SearchIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
);
const FolderOpenIcon = (props) => (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M17.418 3.535a2 2 0 0 0-1.879-.903H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h6"/><path d="m17.491 8.791-.122.122a1 1 0 0 0 0 1.414l.872.872a1 1 0 0 0 1.414 0l1.242-1.242-1.767-1.768Z"/><path d="M22 17a2 2 0 0 0-2 2v1h1a2 2 0 0 0 2-2v-1Z"/></svg>
)
const SparklesIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 11V3"/><path d="M15.5 8.5 22 2"/><path d="M12 11 9.5 8.5"/><path d="M12 11 5.5 2"/><path d="M12 11 2 22"/><path d="M12 11 18.5 22"/><path d="M15.5 15.5 22 22"/><path d="M9.5 15.5 2 22"/><path d="M12 11 15 15.5"/><path d="M12 11 9 15.5"/></svg>
)


// --- Gemini API Call Component ---
const BrainstormUses = ({ tool, language, t }) => {
  const [uses, setUses] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);

  // Function to handle the LLM API call with exponential backoff
  const handleBrainstorm = useCallback(async () => {
    if (loading) return; // Prevent multiple calls while loading

    // If results exist, just toggle expansion
    if (uses) {
      setIsExpanded(!isExpanded);
      return;
    }

    setLoading(true);
    setError(null);
    setIsExpanded(true);
    
    // Fallback content in English if translation is missing
    const tagline = tool[`tagline_${language}`] || tool.tagline_en || 'a generic AI tool';
    const systemPrompt = `Act as a creative consultant. Generate a response containing only a simple, easy-to-read, unordered list (using * or -) with 3 short, non-technical, and highly relatable example use cases for the AI tool named ${tool.name}. The tool is for ${tool.category} and is generally described as: "${tagline}".`;
    
    const userQuery = `Please provide the output entirely in ${language === 'en' ? 'English' : language === 'es' ? 'Spanish' : language === 'fr' ? 'French' : 'Arabic'}.`;

    const payload = {
        contents: [{ parts: [{ text: userQuery }] }],
        systemInstruction: { parts: [{ text: systemPrompt }] },
    };

    let result = null;
    const maxRetries = 3;
    let delay = 1000;

    for (let i = 0; i < maxRetries; i++) {
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                if (i === maxRetries - 1) throw new Error(`API request failed with status ${response.status}`);
                await new Promise(resolve => setTimeout(resolve, delay));
                delay *= 2;
                continue;
            }

            const jsonResponse = await response.json();
            const text = jsonResponse?.candidates?.[0]?.content?.parts?.[0]?.text;

            if (text) {
                result = text;
                break;
            } else {
                if (i === maxRetries - 1) throw new Error("API response structure invalid or empty.");
                await new Promise(resolve => setTimeout(resolve, delay));
                delay *= 2;
            }

        } catch (err) {
            console.error("Gemini API error:", err);
            if (i === maxRetries - 1) setError(t('brainstormError'));
            await new Promise(resolve => setTimeout(resolve, delay));
            delay *= 2;
        }
    }

    setLoading(false);
    if (result) {
        setUses(result);
    }

  }, [tool, language, t, loading, uses, isExpanded]);

  const buttonClasses = `w-full text-sm font-semibold py-2 px-4 rounded-lg transition-all duration-300 
    ${isExpanded ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-emerald-700 text-white hover:bg-emerald-800'}
    flex items-center justify-center gap-2`;
  
  const contentDir = language === 'ar' ? 'rtl' : 'ltr';

  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <button 
        onClick={handleBrainstorm}
        className={buttonClasses}
        disabled={loading}
      >
        {loading ? (
          <>
            <div className="w-4 h-4 border-2 border-white border-dashed rounded-full animate-spin"></div>
            <span>{t('brainstormLoading')}</span>
          </>
        ) : (
          <>
            <SparklesIcon className="w-4 h-4" />
            <span>{t('brainstormBtn')}</span>
          </>
        )}
      </button>

      {isExpanded && (
        <div dir={contentDir} className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <p className="text-sm font-bold text-gray-700 mb-2">{t('brainstormHeader')}</p>
          
          {error && <p className="text-red-500 text-sm">{error}</p>}

          {uses && (
            <div className="text-gray-700 text-sm whitespace-pre-wrap">
              {/* Note: The LLM output is designed to be markdown-like (bullets), 
                  so we use dangerouslySetInnerHTML to render the bullets correctly. */}
              <div dangerouslySetInnerHTML={{ __html: uses.replace(/\*/g, '•').replace(/- /g, '• ') }} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// --- Main Application Component ---
const App = () => {
  const [db, setDb] = useState(null);
  const [authState, setAuthState] = useState('loading'); // 'loading', 'ready', 'error'
  const [currentUserId, setCurrentUserId] = useState('N/A'); 
  const [tools, setTools] = useState([]);
  const [currentLang, setCurrentLang] = useState('en');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('All'); // Holds the selected category value

  // Utility to get translated string
  const t = (key) => TRANSLATIONS[currentLang]?.[key] || TRANSLATIONS.en[key];

  // 1. Firebase Initialization and Authentication
  useEffect(() => {
    // Enable debug logging for Firebase to help diagnose permissions issues
    setLogLevel('debug'); 

    if (Object.keys(firebaseConfig).length === 0) {
      console.error("Firebase config is missing. App cannot fetch real-time data.");
      setAuthState('error');
      return;
    }

    try {
      const app = initializeApp(firebaseConfig);
      const firestore = getFirestore(app);
      const auth = getAuth(app);
      setDb(firestore);

      // Function to attempt sign-in (needed to satisfy security rules)
      const attemptSignIn = async () => {
        try {
            if (initialAuthToken) {
                await signInWithCustomToken(auth, initialAuthToken);
            } else {
                // Since this is a public directory, we sign in anonymously for access
                await signInAnonymously(auth);
            }
        } catch (error) {
            console.error("Initial Firebase authentication attempt failed:", error);
            // We proceed, but the Firestore listener may error if rules require authentication
        }
      };
      attemptSignIn();

      // Listen for auth state change to capture the UID and set app state to ready
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        // Safely store the user ID in state
        setCurrentUserId(user?.uid || 'N/A');
        setAuthState('ready'); 
      });

      return () => unsubscribe(); // Cleanup auth listener
    } catch (e) {
      console.error("Failed to initialize Firebase:", e);
      setAuthState('error');
    }
  }, []);

  // 2. Firestore Data Listener
  useEffect(() => {
    if (authState !== 'ready' || !db) return;

    // Define the full path based on the security rules: /artifacts/{appId}/public/data/tools
    const toolsCollectionPath = `artifacts/${appId}/public/data/tools`;
    const toolsRef = collection(db, toolsCollectionPath);
    const q = query(toolsRef);

    // Set up the real-time listener
    const unsubscribe = onSnapshot(q, (snapshot) => {
      try {
        const toolList = snapshot.docs.map(doc => ({
          id: doc.id,
          // Mocking a lastUpdated field for sorting 'What's New' by creation time (Firestore's doc ID often contains timestamp info)
          lastUpdated: doc.data().lastUpdated || Date.now(), 
          ...doc.data()
        }));
        setTools(toolList);
        console.log("Real-time tool data updated successfully.");
      } catch (e) {
        console.error("Error processing Firestore snapshot:", e);
      }
    }, (error) => {
      // Log the specific Firestore permission error
      console.error("Error in Firestore onSnapshot listener:", error);
    });

    return () => unsubscribe(); // Cleanup listener on component unmount
  }, [authState, db]);


  // Filter and Search Logic
  const filteredTools = tools
    .filter(tool => {
      const searchLower = searchTerm.toLowerCase();

      // Check if the tool category matches the filter (using the new category values)
      const categoryMatch = filterCategory === 'All' || tool.category === filterCategory;

      // Check if the tool name or any translated field matches the search term
      const toolContent = tool[`tagline_${currentLang}`] || tool[`tagline_en`] || '';
      const nameMatch = tool.name.toLowerCase().includes(searchLower);
      const contentMatch = toolContent.toLowerCase().includes(searchLower);

      return categoryMatch && (nameMatch || contentMatch);
    })
    // Simulate "What's New" by sorting by the lastUpdated field (descending)
    .sort((a, b) => b.lastUpdated - a.lastUpdated); 

  // Loading/Error Screen
  if (authState === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
        <div className="w-12 h-12 border-4 border-emerald-700 border-dashed rounded-full animate-spin"></div>
        <p className="mt-4 text-lg font-semibold text-emerald-700">{t('loading')}</p>
      </div>
    );
  }

  if (authState === 'error') {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-red-50 text-red-700 p-8">
        <p className="text-xl font-bold">{t('error')}</p>
        <p className="mt-2 text-sm text-center">Please check your Firebase configuration and security rules. Data connection failed.</p>
      </div>
    );
  }

  // --- Utility Components ---
  const LanguageSelector = () => (
    <div className="flex justify-center sm:justify-end gap-2 p-1 border border-gray-200 rounded-lg bg-gray-50 w-full sm:w-auto">
      {/* Updated languages: en, es, fr, ar */}
      {['en', 'es', 'fr', 'ar'].map(lang => (
        <button
          key={lang}
          onClick={() => setCurrentLang(lang)}
          className={`px-3 py-2 text-sm rounded-md transition duration-150 font-medium ${
            currentLang === lang ? 'bg-emerald-700 text-white shadow-md' : 'text-gray-600 hover:bg-gray-200'
          }`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );

  const AICard = ({ tool }) => {
    // Fallback logic for translated content
    const langContent = {
        tagline: tool[`tagline_${currentLang}`] || tool.tagline_en || t('error'),
        benefits: tool[`benefits_${currentLang}`] || tool.benefits_en || t('error'),
        howToUse: tool[`howToUse_${currentLang}`] || tool.howToUse_en || t('error'),
    };

    // Apply RTL alignment for Arabic text content inside the card
    const cardContentDir = currentLang === 'ar' ? 'rtl' : 'ltr';
    const cardContentAlign = currentLang === 'ar' ? 'text-right' : 'text-left';

    return (
      <div className="bg-white ai-card p-6 rounded-xl border border-gray-100 flex flex-col justify-between h-full hover:shadow-xl transform hover:-translate-y-0.5 transition">
        <div dir={cardContentDir} className={cardContentAlign}>
          <div className={`flex items-center space-x-3 mb-3 ${currentLang === 'ar' ? 'flex-row-reverse space-x-reverse' : ''}`}>
            <span className="text-3xl">{tool.icon || '🤖'}</span>
            <h2 className="text-xl font-bold text-gray-900">{tool.name || 'Untitled Tool'}</h2>
          </div>
          <p className="text-emerald-700 text-base font-semibold mb-4">{langContent.tagline}</p>

          <div className="space-y-4 text-sm">
            <div>
              <p className={`font-bold text-gray-700 mb-1 flex items-center gap-1 ${currentLang === 'ar' ? 'flex-row-reverse' : ''}`}>
                <ZapIcon className="w-4 h-4 text-green-500" />
                <span>{t('benefitsHeader')}</span>:
              </p>
              <p className="text-gray-600">{langContent.benefits}</p>
            </div>
            <div>
              <p className={`font-bold text-gray-700 mb-1 flex items-center gap-1 ${currentLang === 'ar' ? 'flex-row-reverse' : ''}`}>
                <LightbulbIcon className="w-4 h-4 text-emerald-700" />
                <span>{t('howToUseHeader')}</span>:
              </p>
              <p className="text-gray-600">{langContent.howToUse}</p>
            </div>
          </div>
        </div>

        {/* Gemini API Feature Integration */}
        <BrainstormUses tool={tool} language={currentLang} t={t} />

        <div className={`mt-6 pt-4 border-t border-gray-100 flex justify-between items-center ${currentLang === 'ar' ? 'flex-row-reverse' : ''}`}>
          <span className="text-xs text-gray-500 font-medium">
            {t('categoryHeader')}: {tool.category || 'N/A'}
          </span>
          <a href={tool.url} target="_blank" rel="noopener noreferrer"
             className={`text-emerald-700 hover:text-emerald-900 font-semibold transition duration-150 flex items-center gap-1 text-sm ${currentLang === 'ar' ? 'flex-row-reverse' : ''}`}>
            <span>{t('viewDetails')}</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
          </a>
        </div>
      </div>
    );
  };

  // --- Render Main App ---
  return (
    // Apply dynamic directionality to the root container for global RTL support
    <div 
        className="container mx-auto px-4 py-8 max-w-7xl"
        dir={currentLang === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Header - Centered for branding */}
      <header className="text-center pb-8 border-b border-gray-200">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-emerald-700">
          {t('headerTitle')}
        </h1>
        <p className="mt-2 text-lg text-gray-600">
          {t('headerSubtitle')}
        </p>
      </header>

      {/* Controls Section */}
      <div className="py-6 bg-white sticky top-0 z-10 rounded-xl shadow-lg mt-4 px-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">

          {/* 1. PRIMARY: Category Tabs (Discovery Focus) */}
          <div className="w-full md:w-full flex flex-wrap gap-2 p-1 bg-gray-50 rounded-lg border border-gray-200 justify-center">
            {CATEGORIES.map(cat => (
              <button
                key={cat.value}
                onClick={() => {
                  setFilterCategory(cat.value);
                  setSearchTerm(''); // Clear search when category changes
                }}
                className={`flex-grow sm:flex-grow-0 px-4 py-2 text-sm rounded-lg transition duration-150 font-medium whitespace-nowrap
                  ${filterCategory === cat.value 
                    ? 'bg-emerald-700 text-white shadow-md' 
                    : 'text-gray-700 hover:bg-emerald-50 hover:text-emerald-700'
                  }`}
              >
                {t(cat.labelKey)}
              </button>
            ))}
          </div>

        </div>
        
        <div className="flex flex-col sm:flex-row gap-4 mt-4 justify-between items-center">
            {/* 2. SECONDARY: Search Input */}
            <div className="relative w-full sm:w-2/3">
                <span className={`absolute inset-y-0 flex items-center pl-3 ${currentLang === 'ar' ? 'right-0 pr-3 pl-0' : 'left-0'}`}>
                <SearchIcon className="w-5 h-5 text-gray-400" />
                </span>
                <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`w-full pr-4 py-2 border border-gray-300 rounded-lg focus:ring-emerald-700 focus:border-emerald-700 text-gray-800 ${currentLang === 'ar' ? 'text-right pr-10' : 'pl-10'}`}
                placeholder={t('searchPlaceholder')}
                />
            </div>
            
            {/* 3. TERTIARY: Language Selector (Mobile Friendly) */}
            <div className="w-full sm:w-1/3 flex justify-center sm:justify-end">
                <LanguageSelector />
            </div>
        </div>
      </div>

      {/* Directory Results Grid */}
      {filteredTools.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredTools.map(tool => (
            <AICard key={tool.id} tool={tool} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20">
            <FolderOpenIcon className="w-16 h-16 text-gray-400 mx-auto" />
            <p className="mt-4 text-xl font-semibold text-gray-500">{t('noResultsTitle')}</p>
            <p className="text-gray-400">{t('noResultsSubtitle')}</p>
        </div>
      )}

      {/* Optional: Display User ID for debugging/sharing */}
      <div className="text-center mt-12 text-xs text-gray-400 border-t pt-4">
          <p>Logged in User ID: {currentUserId}</p>
          <p>App ID: {appId}</p>
      </div>
    </div>
  );
};

export default App;
