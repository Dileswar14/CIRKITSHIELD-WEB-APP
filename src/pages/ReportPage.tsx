import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  CloudOff,
  CopyCheck,
  Loader2,
  Lock,
  MapPin,
  Mic,
  MicOff,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Upload,
  Volume2,
} from 'lucide-react';
import { IndiaLocationInput, LocationValue } from '../components/IndiaLocationInput';
import { LeafletPinPicker } from '../components/LeafletPinPicker';
import { LivePhotoCapture } from '../components/LivePhotoCapture';
import {
  CategoryIcon,
  ReportStatusLabel,
  SeverityLabel,
} from '../components/StatusText';
import { BHILAI_ZONES, HAZARD_CATEGORIES } from '../data/bhilaiSeedData';
import { useRouter } from '../router/RouterContext';
import { useLanguage } from '../services/languageContext';
import { useReports } from '../services/reportContext';
import {
  AiTriageSummary,
  DuplicateMatchResult,
  EvidencePhoto,
  HazardCategory,
  HazardReport,
  HazardSeverity,
} from '../types/hazard';

const CATEGORY_LIST: HazardCategory[] = [
  'broken_wire',
  'transformer_fault',
  'waterlogging_electrical',
  'exposed_sparking_cable',
  'damaged_pole',
];

const INITIAL_LOCATION: LocationValue = {
  state: 'Chhattisgarh',
  city: 'Bhilai',
  pinCode: '490006',
  zone: BHILAI_ZONES[0].name,
  landmark: '',
  locationSource: 'pilot_preset',
  lat: BHILAI_ZONES[0].demoLat,
  lng: BHILAI_ZONES[0].demoLng,
  xPct: BHILAI_ZONES[0].xPct,
  yPct: BHILAI_ZONES[0].yPct,
};

export function ReportPage() {
  const { navState, navigate } = useRouter();
  const { lang, t } = useLanguage();
  const {
    createReport,
    retryReportSync,
    reports,
    openAlertBox,
    findDuplicateReport,
    confirmDuplicateSighting,
    confirmedDuplicateIds,
  } = useReports();

  const [category, setCategory] = useState<HazardCategory>(
    navState.qrAsset?.category ?? navState.preselectedCategory ?? 'broken_wire'
  );
  const [severity, setSeverity] = useState<HazardSeverity>(
    HAZARD_CATEGORIES[
      navState.qrAsset?.category ?? navState.preselectedCategory ?? 'broken_wire'
    ].defaultSeverity
  );
  const [location, setLocation] = useState<LocationValue>(INITIAL_LOCATION);
  const [assetId, setAssetId] = useState(navState.qrAsset?.assetId ?? '');
  const [description, setDescription] = useState('');
  const [distanceMeters, setDistanceMeters] = useState(12);
  const [beforePhoto, setBeforePhoto] = useState<EvidencePhoto | undefined>(undefined);
  const [aiTriage, setAiTriage] = useState<AiTriageSummary | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [voiceMode, setVoiceMode] = useState<'speech_api' | 'recorder' | null>(null);
  const [voiceLang, setVoiceLang] = useState<'en' | 'hi'>(lang);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [safetyConfirmed, setSafetyConfirmed] = useState(false);
  const [optionalRef, setOptionalRef] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState<HazardReport | null>(null);
  const [isRetryingSync, setIsRetryingSync] = useState(false);
  const [retryNotice, setRetryNotice] = useState<string | null>(null);
  const [confirmFeedback, setConfirmFeedback] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioUploadInputRef = useRef<HTMLInputElement | null>(null);
  const voiceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setVoiceLang(lang);
  }, [lang]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (navState.preselectedCategory) {
      setCategory(navState.preselectedCategory);
      setSeverity(HAZARD_CATEGORIES[navState.preselectedCategory].defaultSeverity);
    }
  }, [navState.preselectedCategory]);

  // Pre-fill form from scanned Pole / Transformer QR Code (?asset=...)
  useEffect(() => {
    if (!navState.qrAsset) return;
    const qr = navState.qrAsset;
    if (qr.assetId) setAssetId(qr.assetId);
    if (qr.category) {
      setCategory(qr.category);
      setSeverity(HAZARD_CATEGORIES[qr.category].defaultSeverity);
    }
    const matchedZone = qr.zone
      ? BHILAI_ZONES.find((z) => z.name.toLowerCase() === qr.zone!.toLowerCase())
      : undefined;
    setLocation((prev) => ({
      ...prev,
      city: qr.city || prev.city,
      zone: qr.zone || prev.zone,
      landmark: qr.landmark || prev.landmark,
      lat: matchedZone ? matchedZone.demoLat : prev.lat,
      lng: matchedZone ? matchedZone.demoLng : prev.lng,
      xPct: matchedZone ? matchedZone.xPct : prev.xPct,
      yPct: matchedZone ? matchedZone.yPct : prev.yPct,
    }));
  }, [navState.qrAsset]);

  // Gemini server-side photo triage whenever a photo is captured/selected
  const handlePhotoChange = async (photo: EvidencePhoto | undefined) => {
    setBeforePhoto(photo);
    setAiTriage(null);
    if (!photo?.dataUrl) return;

    setAiLoading(true);
    try {
      const resp = await fetch('/api/ai/triage-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: photo.dataUrl,
          caption: photo.caption || description.slice(0, 120),
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as Partial<AiTriageSummary> & {
          ok?: boolean;
          triage?: AiTriageSummary;
        };
        const resolved =
          data.triage ??
          (data.suggestedCategory ? (data as unknown as AiTriageSummary) : null);
        if (resolved) {
          setAiTriage(resolved);
        }
      }
    } catch {
      // Non-blocking AI helper
    } finally {
      setAiLoading(false);
    }
  };

  const appendTranscribedText = (spoken: string) => {
    const clean = spoken.trim();
    if (!clean) return;
    setDescription((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
    setVoiceStatus(
      t(
        'Voice input added to visual description.',
        'आवाज़ से विवरण बॉक्स में जोड़ दिया गया है।'
      )
    );
  };

  const transcribeAudioBlob = async (blob: Blob) => {
    setIsTranscribingVoice(true);
    setVoiceError(null);
    setVoiceStatus(
      t(
        'Transcribing voice recording...',
        'रिकॉर्ड की गई आवाज़ को टेक्स्ट में बदला जा रहा है...'
      )
    );
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read audio recording.'));
        reader.readAsDataURL(blob);
      });

      const resp = await fetch('/api/ai/transcribe-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioDataUrl: dataUrl, lang: voiceLang }),
      });

      const payload = (await resp.json()) as {
        ok?: boolean;
        transcript?: string;
        error?: string;
      };

      if (!resp.ok || !payload.transcript) {
        setVoiceStatus(null);
        setVoiceError(
          payload.error ||
            t(
              'Could not transcribe audio. Please try speaking closer to the mic or type below.',
              'आवाज़ को टेक्स्ट में नहीं बदला जा सका। कृपया माइक के पास बोलें या नीचे लिखें।'
            )
        );
        return;
      }

      appendTranscribedText(payload.transcript);
    } catch {
      setVoiceStatus(null);
      setVoiceError(
        t(
          'Voice transcription request failed. Check connection or type manually.',
          'आवाज़ ट्रांसक्रिप्शन विफल रहा। नेटवर्क जांचें या मैन्युअल रूप से लिखें।'
        )
      );
    } finally {
      setIsTranscribingVoice(false);
    }
  };

  const stopActiveRecording = () => {
    if (voiceTimerRef.current) {
      window.clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    if (voiceMode === 'speech_api') {
      recognitionRef.current?.stop();
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
    setVoiceMode(null);
  };

  const startMediaRecorderFallback = async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceStatus(null);
      setVoiceError(
        t(
          'Live microphone recording is unavailable in this browser. Use "Upload Audio" or tap a quick description below.',
          'इस ब्राउज़र में लाइव माइक रिकॉर्डिंग उपलब्ध नहीं है। "ऑडियो अपलोड" या नीचे दिए गए विकल्प चुनें।'
        )
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsListening(false);
        setVoiceMode(null);
        if (voiceTimerRef.current) {
          window.clearTimeout(voiceTimerRef.current);
          voiceTimerRef.current = null;
        }
        const finalType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: finalType });
        audioChunksRef.current = [];
        if (blob.size > 500) {
          void transcribeAudioBlob(blob);
        } else {
          setVoiceStatus(null);
          setVoiceError(
            t(
              'Recording was too short. Tap Speak, wait a moment, and describe what you see.',
              'रिकॉर्डिंग बहुत छोटी थी। "बोलकर लिखें" दबाकर स्पष्ट रूप से बोलें।'
            )
          );
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setVoiceMode('recorder');
      setIsListening(true);
      setVoiceError(null);
      setVoiceStatus(
        t(
          'Recording voice note... Speak clearly in Hindi or English, then tap Stop.',
          'आवाज़ रिकॉर्ड हो रही है... हिन्दी या अंग्रेज़ी में स्पष्ट बोलें, फिर "रोकें" दबाएँ।'
        )
      );

      voiceTimerRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 30000);
    } catch (err) {
      setIsListening(false);
      setVoiceMode(null);
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setVoiceError(
          t(
            'Microphone access was blocked. Allow microphone permission in your browser bar, or use "Upload Audio" / quick phrases below.',
            'माइक्रोफ़ोन अनुमति अवरुद्ध है। ब्राउज़र बार से माइक अनुमति दें, या नीचे "ऑडियो अपलोड" / त्वरित वाक्य चुनें।'
          )
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setVoiceError(
          t(
            'No microphone device found. You can upload a voice note or tap a quick description below.',
            'कोई माइक्रोफ़ोन नहीं मिला। आप ऑडियो फ़ाइल अपलोड कर सकते हैं या नीचे से वाक्य चुन सकते हैं।'
          )
        );
      } else {
        setVoiceError(
          t(
            'Could not access microphone here. Try "Upload Audio" or tap a quick description below.',
            'यहाँ माइक्रोफ़ोन शुरू नहीं हो सका। "ऑडियो अपलोड" या नीचे दिए गए विकल्प उपयोग करें।'
          )
        );
      }
      setVoiceStatus(null);
    }
  };

  const toggleVoiceDictation = () => {
    setVoiceError(null);
    setVoiceStatus(null);

    if (isListening) {
      stopActiveRecording();
      return;
    }

    const Win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (event: {
          results: ArrayLike<{ isFinal?: boolean } & ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: (event: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (event: {
          results: ArrayLike<{ isFinal?: boolean } & ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: (event: { error?: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechCtor = Win.SpeechRecognition || Win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      void startMediaRecorderFallback();
      return;
    }

    let gotSpeechResult = false;
    try {
      const rec = new SpeechCtor();
      rec.lang = voiceLang === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event) => {
        const spokenParts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i]?.[0]?.transcript;
          if (item) spokenParts.push(item.trim());
        }
        const spoken = spokenParts.join(' ').trim();
        if (spoken) {
          gotSpeechResult = true;
          appendTranscribedText(spoken);
        }
      };
      rec.onerror = (event) => {
        const code = event?.error ?? '';
        setIsListening(false);
        setVoiceMode(null);
        // Browser SpeechRecognition frequently fails inside embedded iframes or non-Google Chromium;
        // automatically fall back to MediaRecorder + server Gemini transcription.
        if (
          code === 'network' ||
          code === 'service-not-allowed' ||
          code === 'language-not-supported' ||
          code === 'audio-capture' ||
          code === 'aborted'
        ) {
          void startMediaRecorderFallback();
          return;
        }
        if (code === 'not-allowed') {
          setVoiceError(
            t(
              'Microphone permission is blocked. Allow microphone in browser settings, or use "Upload Audio" / quick phrases below.',
              'माइक्रोफ़ोन अनुमति अवरुद्ध है। ब्राउज़र सेटिंग्स में माइक अनुमति दें, या नीचे "ऑडियो अपलोड" / त्वरित वाक्य चुनें।'
            )
          );
          return;
        }
        if (code === 'no-speech') {
          setVoiceError(
            t(
              'No speech detected. Tap Speak again and speak clearly, or use a quick phrase below.',
              'कोई आवाज़ नहीं सुनाई दी। फिर से दबाएँ और स्पष्ट बोलें, या नीचे से वाक्य चुनें।'
            )
          );
          return;
        }
        void startMediaRecorderFallback();
      };
      rec.onend = () => {
        setIsListening(false);
        setVoiceMode(null);
        if (gotSpeechResult) {
          setVoiceStatus(
            t(
              'Voice dictation added to visual description.',
              'बोलकर लिखा गया विवरण जोड़ दिया गया है।'
            )
          );
        }
      };
      recognitionRef.current = rec;
      rec.start();
      setVoiceMode('speech_api');
      setIsListening(true);
      setVoiceStatus(
        t(
          `Listening (${voiceLang === 'hi' ? 'Hindi' : 'English'})... Speak clearly now.`,
          `सुन रहे हैं (${voiceLang === 'hi' ? 'हिन्दी' : 'English'})... कृपया स्पष्ट बोलें।`
        )
      );
    } catch {
      setIsListening(false);
      setVoiceMode(null);
      void startMediaRecorderFallback();
    }
  };

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void transcribeAudioBlob(file);
  };

  const speakDescriptionAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const textToRead =
      description.trim() ||
      t(
        'Visual description box is currently empty. Use Speak or type what you see.',
        'विवरण बॉक्स अभी खाली है। बोलकर लिखें या टाइप करें।'
      );
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(textToRead);
      utter.lang = voiceLang === 'hi' ? 'hi-IN' : 'en-IN';
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speechSynthesis failure
    }
  };

  const liveDuplicate: DuplicateMatchResult | null = useMemo(() => {
    return findDuplicateReport({
      category,
      city: location.city,
      zone: location.zone,
      pinCode: location.pinCode,
      landmark: location.landmark,
      assetId: assetId.trim() || undefined,
      lat: location.lat,
      lng: location.lng,
      xPct: location.xPct,
      yPct: location.yPct,
    });
  }, [findDuplicateReport, category, location, assetId]);

  const handleCategoryChange = (cat: HazardCategory) => {
    setCategory(cat);
    setSeverity(HAZARD_CATEGORIES[cat].defaultSeverity);
    setConfirmFeedback(null);
    setErrorMsg(null);
  };

  const handleConfirmExisting = (reportId: string, trackingCode: string) => {
    const res = confirmDuplicateSighting(reportId);
    if (res.ok) {
      setConfirmFeedback(
        t(
          `Your sighting was added to ${trackingCode} (+1 citizen confirmation). No duplicate report or extra image was saved.`,
          `आपकी पुष्टि ${trackingCode} में जोड़ दी गई (+1 नागरिक पुष्टि)। डुप्लिकेट रिपोर्ट नहीं बनाई गई।`
        )
      );
    } else if (res.alreadyConfirmed) {
      setConfirmFeedback(
        t(
          `You already confirmed ${trackingCode} in this session. You can track its live progress below.`,
          `आप इस सत्र में पहले ही ${trackingCode} की पुष्टि कर चुके हैं।`
        )
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setRetryNotice(null);

    if (liveDuplicate) {
      setErrorMsg(
        t(
          `Duplicate prevented: This ${HAZARD_CATEGORIES[category].shortLabel.toLowerCase()} in ${liveDuplicate.report.zone} is already reported (${liveDuplicate.report.trackingCode}). Confirm the existing report above instead of creating a duplicate.`,
          `डुप्लिकेट रोका गया: ${liveDuplicate.report.zone} में यह समस्या पहले ही दर्ज है (${liveDuplicate.report.trackingCode})। कृपया ऊपर मौजूदा रिपोर्ट की पुष्टि करें।`
        )
      );
      return;
    }

    if (!location.state.trim() || location.state.trim().length < 2) {
      setErrorMsg(t('Please select or enter a valid state.', 'कृपया मान्य राज्य चुनें या दर्ज करें।'));
      return;
    }
    if (!location.city.trim() || location.city.trim().length < 2) {
      setErrorMsg(
        t(
          'Please enter your city, town, or district (at least 2 characters).',
          'कृपया अपना शहर या जिला दर्ज करें (कम से कम 2 अक्षर)।'
        )
      );
      return;
    }
    if (!location.zone.trim() || location.zone.trim().length < 2) {
      setErrorMsg(
        t(
          'Please enter your locality, ward, or sector (at least 2 characters).',
          'कृपया अपना मोहल्ला, वार्ड या सेक्टर दर्ज करें (कम से कम 2 अक्षर)।'
        )
      );
      return;
    }
    if (location.pinCode && !/^\d{6}$/.test(location.pinCode.trim())) {
      setErrorMsg(t('Indian PIN code must be 6 digits (or leave blank if unknown).', 'पिन कोड 6 अंकों का होना चाहिए।'));
      return;
    }
    if (!location.landmark.trim() || location.landmark.trim().length < 5) {
      setErrorMsg(t('Please enter a specific street or landmark (at least 5 characters).', 'कृपया सड़क या लैंडमार्क का नाम लिखें (कम से कम 5 अक्षर)।'));
      return;
    }
    if (!description.trim() || description.trim().length < 15) {
      setErrorMsg(t('Please provide a clear description of what you observed (at least 15 characters).', 'कृपया जो देखा है उसका स्पष्ट विवरण लिखें (कम से कम 15 अक्षर)।'));
      return;
    }
    if (distanceMeters < 10) {
      setErrorMsg(t('Please observe and report only from at least 10 meters away.', 'कृपया कम से कम 10 मीटर दूर से ही देखें और रिपोर्ट करें।'));
      return;
    }
    if (!safetyConfirmed) {
      setErrorMsg(t('Please confirm that you are maintaining a safe distance and have not touched any equipment.', 'कृपया पुष्टि करें कि आप सुरक्षित दूरी बनाए हुए हैं और किसी तार को नहीं छुआ है।'));
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createReport({
        category,
        severity,
        state: location.state,
        city: location.city,
        pinCode: location.pinCode,
        zone: location.zone,
        landmark: location.landmark,
        assetId: assetId.trim().toUpperCase() || undefined,
        locationSource: location.locationSource,
        xPct: location.xPct,
        yPct: location.yPct,
        lat: location.lat,
        lng: location.lng,
        description,
        distanceObservedMeters: distanceMeters,
        beforePhoto,
        aiTriageSummary: aiTriage ?? undefined,
        optionalCallbackRef: optionalRef,
      });

      if (!result.ok) {
        setErrorMsg(result.errorMessage);
        return;
      }

      setSubmittedReport(result.report);
      if (result.errorMessage) {
        setRetryNotice(result.errorMessage);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeCategoryMeta = HAZARD_CATEGORIES[category];
  const mapScope =
    location.city.trim().toLowerCase() === 'bhilai' ? 'bhilai' : 'india';

  const categoryStyles: Record<
    HazardCategory,
    { activeSurface: string; iconBg: string; distanceColor: string }
  > = {
    broken_wire: {
      activeSurface:
        'border-[#FF6500] bg-gradient-to-br from-orange-50/90 to-white dark:from-[#261206]/75 dark:to-[#071636] text-[#011C4A] dark:text-white shadow-sm',
      iconBg: 'bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white',
      distanceColor: 'text-[#FF6500] dark:text-[#FF9C00]',
    },
    transformer_fault: {
      activeSurface:
        'border-[#FF9C00] bg-gradient-to-br from-amber-50/90 to-white dark:from-[#261906]/70 dark:to-[#071636] text-[#011C4A] dark:text-white shadow-sm',
      iconBg: 'bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white',
      distanceColor: 'text-[#D97706] dark:text-[#FF9C00]',
    },
    waterlogging_electrical: {
      activeSurface:
        'border-[#0064FE] bg-gradient-to-br from-blue-50/90 to-white dark:from-[#0A2356]/85 dark:to-[#071636] text-[#011C4A] dark:text-white shadow-sm',
      iconBg: 'bg-gradient-to-br from-[#0064FE] to-[#011C4A] text-white',
      distanceColor: 'text-[#0064FE] dark:text-[#60A5FA]',
    },
    exposed_sparking_cable: {
      activeSurface:
        'border-[#FF6500] bg-gradient-to-br from-orange-50/90 to-white dark:from-[#281306]/75 dark:to-[#071636] text-[#011C4A] dark:text-white shadow-sm',
      iconBg: 'bg-gradient-to-br from-[#FF6500] to-[#FF9C00] text-white',
      distanceColor: 'text-[#FF6500] dark:text-[#FF9C00]',
    },
    damaged_pole: {
      activeSurface:
        'border-[#011C4A] dark:border-[#3B82F6] bg-gradient-to-br from-[#F3F6FB] to-white dark:from-[#0C2454]/85 dark:to-[#071636] text-[#011C4A] dark:text-white shadow-sm',
      iconBg: 'bg-gradient-to-br from-[#011C4A] to-[#0064FE] text-white',
      distanceColor: 'text-[#011C4A] dark:text-[#93C5FD]',
    },
  };

  const liveSubmittedReport = useMemo(() => {
    if (!submittedReport) return null;
    return (
      reports.find(
        (r) =>
          r.id === submittedReport.id ||
          r.trackingCode === submittedReport.trackingCode
      ) ?? submittedReport
    );
  }, [reports, submittedReport]);

  const handleRetrySync = async () => {
    if (!liveSubmittedReport || isRetryingSync) return;
    setIsRetryingSync(true);
    setRetryNotice(null);
    try {
      const res = await retryReportSync(liveSubmittedReport.id);
      if (res.report) {
        setSubmittedReport(res.report);
      }
      if (!res.ok && res.errorMessage) {
        setRetryNotice(res.errorMessage);
      } else if (res.ok) {
        setRetryNotice(
          res.syncedToCloud
            ? 'Cloud Firestore synchronization confirmed.'
            : 'Validated and logged via server public intake.'
        );
      }
    } finally {
      setIsRetryingSync(false);
    }
  };

  if (liveSubmittedReport) {
    const syncStatus = liveSubmittedReport.syncStatus ?? 'pending';
    const isFailed = syncStatus === 'failed';
    const isQueuedOffline = syncStatus === 'queued_offline';
    const isFirestoreSynced =
      syncStatus === 'synced' && liveSubmittedReport.syncTarget === 'firestore';
    const isServerIntakePendingFirestore =
      syncStatus === 'pending' && liveSubmittedReport.syncTarget === 'server_intake';

    const topAccentClass = isFailed
      ? 'border-t-[#FF6500]'
      : isQueuedOffline
        ? 'border-t-[#FF9C00]'
        : isFirestoreSynced
          ? 'border-t-emerald-500'
          : 'border-t-[#0064FE]';

    const badgeBgClass = isFailed
      ? 'bg-[#FF6500] text-white'
      : isQueuedOffline
        ? 'bg-[#FF9C00] text-[#011C4A]'
        : isFirestoreSynced
          ? 'bg-emerald-600 text-white'
          : 'bg-[#0064FE] text-white';

    return (
      <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-12">
        <div
          className={`bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 ${topAccentClass} rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm`}
        >
          <div className="flex items-start gap-3.5">
            <span
              className={`w-11 h-11 rounded-xl ${badgeBgClass} flex items-center justify-center shrink-0`}
            >
              {isFailed ? (
                <AlertTriangle className="w-6 h-6" />
              ) : isQueuedOffline ? (
                <CloudOff className="w-6 h-6" />
              ) : (
                <CheckCircle2 className="w-6 h-6" />
              )}
            </span>
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0064FE] dark:text-[#60A5FA]">
                {isFirestoreSynced
                  ? t('Confirmed in Cloud Firestore', 'Cloud Firestore में सुरक्षित दर्ज')
                  : isServerIntakePendingFirestore
                    ? t('Server Public Intake Confirmed', 'सर्वर पब्लिक इनटेक पर पुष्टि हो गई')
                    : isQueuedOffline
                      ? t('Queued Offline (Pending Sync)', 'ऑफ़लाइन कतार में (सिंक बाकी)')
                      : t('Saved Locally — Cloud Sync Needs Retry', 'स्थानीय रूप से सुरक्षित — क्लाउड सिंक पुनः प्रयास आवश्यक')}
              </div>
              <h1 className="text-2xl font-bold text-[#011C4A] dark:text-white">
                {isFirestoreSynced
                  ? t('Hazard Report Synced to Cloud', 'खतरा रिपोर्ट क्लाउड में सिंक हो गई')
                  : isServerIntakePendingFirestore
                    ? t('Hazard Report Validated & Logged', 'खतरा रिपोर्ट सत्यापित और दर्ज')
                    : isQueuedOffline
                      ? t('Hazard Report Queued Offline', 'खतरा रिपोर्ट ऑफ़लाइन कतार में सहेजी गई')
                      : t('Hazard Report Logged — Sync Pending Retry', 'रिपोर्ट सहेजी गई — सिंक पुनः प्रयास करें')}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Your observation for{' '}
                <strong className="text-[#011C4A] dark:text-white">
                  {liveSubmittedReport.city}, {liveSubmittedReport.state}
                </strong>{' '}
                has been recorded and a{' '}
                <strong className="text-[#FF6500] dark:text-[#FF9C00]">
                  Local Area Safety Alert{beforePhoto ? ' (with Hazard Photo)' : ''}
                </strong>{' '}
                was triggered for nearby residents.
              </p>
            </div>
          </div>

          <div
            role="status"
            className={`p-3.5 rounded-xl border text-xs leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isFailed
                ? 'bg-[#FF6500]/10 border-[#FF6500]/40 text-[#011C4A] dark:text-orange-100'
                : isQueuedOffline
                  ? 'bg-amber-50 dark:bg-[#261906] border-amber-300 dark:border-[#FF9C00]/40 text-amber-950 dark:text-amber-100'
                  : isFirestoreSynced
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-100'
                    : 'bg-blue-50 dark:bg-[#0A2252] border-blue-200 dark:border-[#0064FE]/40 text-[#011C4A] dark:text-blue-100'
            }`}
          >
            <div className="space-y-0.5">
              <div className="font-bold">
                Cloud Sync Status:{' '}
                <span className="font-mono uppercase">{syncStatus}</span>
              </div>
              <p>
                {isFirestoreSynced
                  ? 'Verified write confirmed in Cloud Firestore.'
                  : isServerIntakePendingFirestore
                    ? 'Validated and stored on the CIRKITSHIELD backend public intake (/api/reports/public). Server-to-Firestore Admin persistence is not yet enabled on this project.'
                    : isQueuedOffline
                      ? 'Your device is offline. This report is saved locally and will automatically submit when connection returns.'
                      : liveSubmittedReport.syncError ||
                        retryNotice ||
                        'Could not confirm cloud persistence yet. Your report details are safely preserved locally for retry.'}
              </p>
            </div>

            {(isFailed || isQueuedOffline) && (
              <button
                type="button"
                disabled={isRetryingSync}
                onClick={() => void handleRetrySync()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0064FE] hover:bg-[#0052D4] text-white font-semibold shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRetryingSync ? 'animate-spin' : ''}`}
                />
                <span>{isRetryingSync ? 'Retrying...' : 'Retry Cloud Sync'}</span>
              </button>
            )}
          </div>

          {retryNotice && !isFailed && (
            <div className="text-xs font-medium text-[#0064FE] dark:text-[#60A5FA]">
              {retryNotice}
            </div>
          )}

          <div className="bg-gradient-to-r from-blue-50/90 to-[#F3F6FB] dark:from-[#0A2356]/90 dark:to-[#041029] border border-blue-200/80 dark:border-[#0064FE]/40 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA]">
                Public Tracking ID
              </div>
              <div className="mt-1 text-2xl font-mono font-bold text-[#011C4A] dark:text-white tabular-nums">
                {liveSubmittedReport.trackingCode}
              </div>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 max-w-xs leading-relaxed">
              Save this ID to follow solver category confirmation, estimated repair
              time, Before &amp; After photos, and resolution alerts.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openAlertBox(liveSubmittedReport.city)}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#FF6500] hover:bg-[#E05900] rounded-xl transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span>View Local Area Alert Box</span>
            </button>
            <button
              type="button"
              onClick={() =>
                navigate('/track', { trackingCode: liveSubmittedReport.trackingCode })
              }
              className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-xl transition-colors cursor-pointer"
            >
              Track This Report
            </button>
            <button
              type="button"
              onClick={() => navigate('/map')}
              className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-[#011C4A] dark:text-slate-100 bg-white dark:bg-[#041029] border border-slate-300 dark:border-[#1E3A73] hover:bg-[#F3F6FB] dark:hover:bg-[#0C204C] rounded-xl transition-colors cursor-pointer"
            >
              View on Public Hazard Map
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmittedReport(null);
                setRetryNotice(null);
                setLocation((prev) => ({ ...prev, landmark: '' }));
                setDescription('');
                setBeforePhoto(undefined);
                setOptionalRef('');
                setSafetyConfirmed(false);
              }}
              className="text-sm font-semibold text-[#0064FE] dark:text-[#60A5FA] hover:underline px-2 py-2 cursor-pointer"
            >
              Submit another report
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="max-w-3xl mb-8 space-y-2">
        <div className="text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA]">
          {t(
            'Pan-India Citizen Hazard Reporting · Initial Pilot in Bhilai, Chhattisgarh',
            'पूरे भारत में नागरिक रिपोर्टिंग · भिलाई, छत्तीसगढ़ पायलट'
          )}
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-[#011C4A] dark:text-white">
          {t(
            'Report an Electrical Hazard Anywhere in India',
            'भारत में कहीं भी विद्युत खतरे की रिपोर्ट करें'
          )}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
          {t(
            'Pick the hazard type, enter your PIN code or GPS location, snap a safe photo from 10m+ away, and submit in seconds.',
            'खतरे का प्रकार चुनें, पिन कोड या GPS स्थान चुनें, 10 मीटर दूर से फ़ोटो लें और सेकंड में भेजें।'
          )}
        </p>

        {navState.qrAsset && (
          <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-[#0A2252] border border-[#0064FE]/35 text-xs font-semibold text-[#011C4A] dark:text-blue-100">
            <QrCode className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA]" />
            <span>
              {t('Scanned Pole / Transformer QR Asset:', 'स्कैन किया गया खंभा / ट्रांसफार्मर QR:')}{' '}
              <span className="font-mono font-bold text-[#0064FE] dark:text-[#60A5FA]">
                {navState.qrAsset.assetId}
              </span>
            </span>
          </div>
        )}
      </div>

      {/* Safety Alert Banner */}
      <div className="mb-8 p-5 rounded-2xl bg-gradient-to-r from-orange-50/90 to-amber-50/40 dark:from-[#261206]/75 dark:to-[#071636] border border-[#FF6500]/35 border-t-4 border-t-[#FF6500] flex flex-col sm:flex-row items-start gap-3.5">
        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white flex items-center justify-center shrink-0">
          <ShieldAlert className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="space-y-1 text-sm text-[#011C4A] dark:text-slate-100">
          <p className="font-bold">
            Do not approach wires or flooded poles to take close-up details.
          </p>
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            Always treat broken, hanging, or quiet wires as energized. No visual check or
            automated AI system can tell whether a wire is electrically live or safe. For
            immediate danger to life, call emergency services on{' '}
            <span className="font-mono font-bold text-[#FF6500] dark:text-[#FF9C00]">112</span>.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#0064FE] rounded-2xl p-6 sm:p-7 space-y-6 shadow-xs"
          noValidate
        >
          {/* Hazard Category Selector */}
          <fieldset className="space-y-3">
            <legend className="text-sm font-bold text-[#011C4A] dark:text-white">
              1. What Hazard Do You See?
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CATEGORY_LIST.map((catId) => {
                const item = HAZARD_CATEGORIES[catId];
                const active = category === catId;
                const catTheme = categoryStyles[catId];
                return (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => handleCategoryChange(catId)}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? catTheme.activeSurface
                        : 'border-slate-200 dark:border-[#1E3A73]/80 bg-[#F3F6FB]/50 dark:bg-[#041029] text-slate-700 dark:text-slate-200 hover:border-[#0064FE]/60'
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                        active
                          ? catTheme.iconBg
                          : 'bg-white dark:bg-[#0C204C] text-[#011C4A] dark:text-[#60A5FA] border border-slate-200/80 dark:border-[#1E3A73]'
                      }`}
                    >
                      <CategoryIcon category={catId} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold leading-snug">
                        {item.label}
                      </div>
                      <div className={`text-[11px] font-semibold mt-0.5 ${catTheme.distanceColor}`}>
                        Stay {item.safeDistanceMeters}m+ away
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-200 bg-gradient-to-r from-[#F3F6FB] to-blue-50/50 dark:from-[#041029] dark:to-[#0A2252]/60 border border-slate-200/80 dark:border-[#1E3A73]/70 rounded-xl p-3.5 leading-relaxed">
              <strong className="text-[#0064FE] dark:text-[#60A5FA]">Safety tip:</strong>{' '}
              {activeCategoryMeta.immediateAdvice}
            </p>
          </fieldset>

          {/* Pan-India Location Input */}
          <div className="pt-3 border-t border-slate-200 dark:border-[#1E3A73]/60 space-y-4">
            <IndiaLocationInput
              value={location}
              onChange={(next) => {
                setLocation(next);
                setConfirmFeedback(null);
                setErrorMsg(null);
              }}
            />

            {/* Live Duplicate Hazard Detection Card */}
            {liveDuplicate && (
              <div
                role="status"
                className="rounded-2xl border border-[#FF9C00] bg-gradient-to-br from-amber-50/95 via-orange-50/60 to-white dark:from-[#281606]/90 dark:via-[#1C1107] dark:to-[#071636] border-t-4 border-t-[#FF6500] p-4 sm:p-5 space-y-4 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FF9C00] to-[#FF6500] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <CopyCheck className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-[#FF6500] dark:text-[#FF9C00]">
                        Duplicate Hazard Detected · Storage Protected
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#011C4A] dark:text-white leading-snug">
                        This problem has already been reported in this area
                      </h3>
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        {liveDuplicate.reason} To avoid duplicate entries and save
                        storage, new registration for the same active issue is blocked.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Existing Report Details */}
                <div className="bg-white/90 dark:bg-[#041029]/90 border border-slate-200 dark:border-[#1E3A73] rounded-xl p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div
                    className={`${
                      liveDuplicate.report.beforePhoto ? 'sm:col-span-8' : 'sm:col-span-12'
                    } space-y-2`}
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#011C4A] dark:text-white tabular-nums">
                        {liveDuplicate.report.trackingCode}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <SeverityLabel severity={liveDuplicate.report.severity} />
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <ReportStatusLabel status={liveDuplicate.report.status} />
                    </div>

                    <div className="text-xs sm:text-sm font-bold text-[#011C4A] dark:text-white">
                      {HAZARD_CATEGORIES[liveDuplicate.report.category].label} —{' '}
                      {liveDuplicate.report.zone}, {liveDuplicate.report.city}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong>Landmark:</strong> {liveDuplicate.report.landmark}.{' '}
                      {liveDuplicate.report.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                      {liveDuplicate.report.estimatedResolutionTime && (
                        <span className="inline-flex items-center gap-1 text-[#0064FE] dark:text-[#60A5FA] tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          ETA: {liveDuplicate.report.estimatedResolutionTime}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 tabular-nums">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        {1 + (liveDuplicate.report.duplicateConfirmations ?? 0)} citizen
                        {1 + (liveDuplicate.report.duplicateConfirmations ?? 0) === 1
                          ? ''
                          : 's'}{' '}
                        confirmed
                      </span>
                    </div>
                  </div>

                  {liveDuplicate.report.beforePhoto && (
                    <div className="sm:col-span-4">
                      <div className="rounded-lg overflow-hidden border border-orange-200 dark:border-[#FF6500]/40 bg-[#F3F6FB] dark:bg-[#020B1E]">
                        <img
                          src={liveDuplicate.report.beforePhoto.dataUrl}
                          alt="Existing citizen hazard photo"
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[4/3] object-cover"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {confirmFeedback && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-500/40 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{confirmFeedback}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={confirmedDuplicateIds.includes(liveDuplicate.report.id)}
                    onClick={() =>
                      handleConfirmExisting(
                        liveDuplicate.report.id,
                        liveDuplicate.report.trackingCode
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                      confirmedDuplicateIds.includes(liveDuplicate.report.id)
                        ? 'bg-emerald-600 text-white opacity-85 cursor-default'
                        : 'bg-[#FF6500] hover:bg-[#E05900] text-white'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {confirmedDuplicateIds.includes(liveDuplicate.report.id)
                        ? 'Confirmed Same Hazard'
                        : 'Confirm Same Issue (+1 Sighting)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigate('/track', {
                        trackingCode: liveDuplicate.report.trackingCode,
                      })
                    }
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0064FE] hover:bg-[#0052D4] rounded-xl transition-colors cursor-pointer"
                  >
                    Track Existing Report &rarr;
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/map')}
                    className="px-3.5 py-2 text-xs font-semibold text-[#011C4A] dark:text-slate-100 bg-white dark:bg-[#041029] border border-slate-300 dark:border-[#1E3A73] hover:bg-[#F3F6FB] dark:hover:bg-[#0C204C] rounded-xl transition-colors cursor-pointer"
                  >
                    View on Map
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Severity & Description */}
          <div className="pt-3 border-t border-slate-200 dark:border-[#1E3A73]/60 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="report-severity" className="block text-sm font-bold text-[#011C4A] dark:text-white">
                3. Observed Urgency
              </label>
              <select
                id="report-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as HazardSeverity)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-sm text-[#011C4A] dark:text-slate-100"
              >
                <option value="critical">Critical — Immediate street risk / sparking</option>
                <option value="high">High — Active hazard near foot traffic</option>
                <option value="medium">Medium — Structural wear or early fault</option>
                <option value="low">Low — Precautionary inspection</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="report-description" className="block text-sm font-bold text-[#011C4A] dark:text-white">
                  {t(
                    '4. Visual Description (Observed from Safe Distance)',
                    '4. जो आपने देखा उसका विवरण (सुरक्षित दूरी से)'
                  )}
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    role="group"
                    aria-label={t('Voice language', 'आवाज़ की भाषा')}
                    className="inline-flex rounded-lg border border-slate-200 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#041029] p-0.5 text-[11px] font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => setVoiceLang('hi')}
                      aria-pressed={voiceLang === 'hi'}
                      className={`px-2 py-1 rounded-md cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#0064FE] ${
                        voiceLang === 'hi'
                          ? 'bg-[#0064FE] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      हिन्दी
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceLang('en')}
                      aria-pressed={voiceLang === 'en'}
                      className={`px-2 py-1 rounded-md cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#0064FE] ${
                        voiceLang === 'en'
                          ? 'bg-[#0064FE] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      EN
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={toggleVoiceDictation}
                    disabled={isTranscribingVoice}
                    aria-pressed={isListening}
                    aria-busy={isTranscribingVoice}
                    aria-controls="report-description"
                    aria-describedby="voice-status-region"
                    aria-label={
                      isListening
                        ? t('Stop voice input', 'आवाज़ रिकॉर्डिंग रोकें')
                        : t(
                            `Speak visual description in ${voiceLang === 'hi' ? 'Hindi' : 'English'}`,
                            `${voiceLang === 'hi' ? 'हिन्दी' : 'English'} में बोलकर विवरण लिखें`
                          )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0064FE] disabled:opacity-60 ${
                      isListening
                        ? 'bg-[#FF6500] text-white border-[#FF6500] animate-pulse'
                        : 'bg-[#F3F6FB] dark:bg-[#041029] text-[#011C4A] dark:text-[#60A5FA] border-slate-200 dark:border-[#1E3A73] hover:border-[#0064FE]'
                    }`}
                  >
                    {isTranscribingVoice ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        <span>{t('Transcribing...', 'लिख रहे हैं...')}</span>
                      </>
                    ) : isListening ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('Stop Speaking', 'बोलना बंद करें')}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('Speak (HI / EN)', 'बोलकर लिखें (HI / EN)')}</span>
                      </>
                    )}
                  </button>

                  <input
                    ref={audioUploadInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioFileUpload}
                    className="sr-only"
                    aria-label={t('Upload audio recording for transcription', 'ऑडियो रिकॉर्डिंग अपलोड करें')}
                  />
                  <button
                    type="button"
                    onClick={() => audioUploadInputRef.current?.click()}
                    disabled={isTranscribingVoice}
                    title={t('Upload an audio clip if microphone is unavailable', 'यदि माइक उपलब्ध न हो तो ऑडियो क्लिप अपलोड करें')}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-lg text-xs font-medium border border-slate-200 dark:border-[#1E3A73] bg-white dark:bg-[#041029] text-slate-700 dark:text-slate-200 hover:border-[#0064FE] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0064FE]"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{t('Audio File', 'ऑडियो फ़ाइल')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={speakDescriptionAloud}
                    title={t('Listen to current description aloud', 'लिखा हुआ विवरण सुनें')}
                    aria-label={t('Read visual description aloud', 'विवरण पढ़कर सुनाएँ')}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-lg text-xs font-medium border border-slate-200 dark:border-[#1E3A73] bg-white dark:bg-[#041029] text-slate-700 dark:text-slate-200 hover:border-[#0064FE] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0064FE]"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">{t('Listen', 'सुनें')}</span>
                  </button>
                </div>
              </div>

              <textarea
                id="report-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-describedby="voice-status-region"
                placeholder={t(
                  'Describe what is visible (e.g., drooping service cable over footpath, standing water around feeder box, damaged pole base).',
                  'जो दिख रहा है लिखें या बोलें (जैसे: फुटपाथ के ऊपर लटकता तार, फीडर बॉक्स के पास जलभराव, झुका हुआ खंभा)।'
                )}
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-sm text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-[#0064FE]"
                required
              />

              {/* 1-Tap Accessible Quick-Phrase Buttons */}
              <div className="flex flex-wrap items-center gap-1.5" aria-label={t('Quick hazard descriptions', 'त्वरित खतरा विवरण')}>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                  {t('Quick fill:', 'त्वरित चुनें:')}
                </span>
                {[
                  {
                    en: 'Broken overhead wire hanging low over the street near pedestrians.',
                    hi: 'सड़क और पैदल रास्ते के ऊपर बिजली का टूटा तार नीचे लटक रहा है।',
                    labelEn: 'Low hanging broken wire',
                    labelHi: 'लटकता टूटा तार',
                  },
                  {
                    en: 'Sparking / smoke visible from open feeder pillar or transformer.',
                    hi: 'खुले फीडर बॉक्स या ट्रांसफार्मर से चिंगारी और धुआँ निकल रहा है।',
                    labelEn: 'Sparking feeder / transformer',
                    labelHi: 'चिंगारी / धुआँ',
                  },
                  {
                    en: 'Rainwater accumulation around live electrical pole base.',
                    hi: 'बिजली के खंभे और बॉक्स के चारों ओर बारिश का पानी भरा हुआ है।',
                    labelEn: 'Waterlogging near pole',
                    labelHi: 'खंभे के पास जलभराव',
                  },
                  {
                    en: 'Cracked and leaning concrete pole creating road risk.',
                    hi: 'बिजली का खंभा दरार के साथ एक तरफ झुका हुआ है।',
                    labelEn: 'Leaning / damaged pole',
                    labelHi: 'झुका हुआ खंभा',
                  },
                ].map((phrase) => (
                  <button
                    key={phrase.labelEn}
                    type="button"
                    onClick={() =>
                      setDescription((prev) => {
                        const text = lang === 'hi' ? phrase.hi : phrase.en;
                        return prev.trim() ? `${prev.trim()} ${text}` : text;
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#F3F6FB] dark:bg-[#041029] hover:bg-blue-50 dark:hover:bg-[#0D2558] border border-slate-200 dark:border-[#1E3A73] text-[11px] font-medium text-[#011C4A] dark:text-slate-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0064FE]"
                  >
                    + {lang === 'hi' ? phrase.labelHi : phrase.labelEn}
                  </button>
                ))}
              </div>

              <div id="voice-status-region" role="status" aria-live="polite" className="min-h-[16px]">
                {voiceStatus && (
                  <p className="text-[11px] font-semibold text-[#0064FE] dark:text-[#60A5FA]">
                    {voiceStatus}
                  </p>
                )}
                {voiceError && (
                  <p className="text-[11px] font-medium text-[#FF6500] dark:text-[#FF9C00]">
                    {voiceError}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="report-distance" className="block text-xs font-bold text-[#011C4A] dark:text-slate-200">
                  {t('Observation Distance (m)', 'देखने की दूरी (मीटर)')}
                </label>
                <input
                  id="report-distance"
                  type="number"
                  min={10}
                  max={200}
                  value={distanceMeters}
                  onChange={(e) => setDistanceMeters(Number(e.target.value) || 10)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-sm text-[#011C4A] dark:text-slate-100 tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="report-asset-id" className="block text-xs font-bold text-[#011C4A] dark:text-slate-200">
                  {t('Pole / Transformer QR ID', 'खंभा / ट्रांसफार्मर QR आईडी')}
                </label>
                <input
                  id="report-asset-id"
                  type="text"
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  placeholder="e.g., BHL-POLE-S6-104"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] font-mono text-xs text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="report-callback" className="block text-xs font-bold text-[#011C4A] dark:text-slate-200">
                  {t('Optional Private Note', 'वैकल्पिक निजी नोट')}
                </label>
                <input
                  id="report-callback"
                  type="text"
                  value={optionalRef}
                  onChange={(e) => setOptionalRef(e.target.value)}
                  placeholder={t('Kept private', 'निजी रखा जाएगा')}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-[#1E3A73] bg-white dark:bg-[#020B1E] text-sm text-[#011C4A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
            </div>
          </div>

          {/* 5. Live Camera / Photo Upload (Before Photo) + Server-Side Gemini AI Triage */}
          <div className="pt-3 border-t border-slate-200 dark:border-[#1E3A73]/60 space-y-4">
            <LivePhotoCapture
              label={t(
                '5. Live Hazard Photo (Shared in Local Area Alerts)',
                '5. लाइव खतरे की फ़ोटो (स्थानीय अलर्ट में साझा की जाएगी)'
              )}
              helperText={t(
                'Click a live photo or upload an image from at least 10 meters away. Server-side AI assists with category/blur checks; Operations Admin confirms final dispatch.',
                'कम से कम 10 मीटर दूर से फ़ोटो लें या अपलोड करें। AI श्रेणी व धुंधलेपन में मदद करता है; अंतिम पुष्टि एडमिन करते हैं।'
              )}
              value={beforePhoto}
              onChange={(photo) => void handlePhotoChange(photo)}
              sampleDemoPhotoUrl="/src/assets/images/demo_before_damaged_pole_1795716651302.jpg"
              sampleDemoCaption="Sample hazard photo captured from 12m safe distance."
            />

            {aiLoading && (
              <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-[#0A2252] border border-[#0064FE]/30 text-xs font-semibold text-[#0064FE] dark:text-[#60A5FA] flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>
                  {t(
                    'Running server-side AI photo triage (category suggestion & blur check)...',
                    'सर्वर पर AI फ़ोटो जांच हो रही है (श्रेणी सुझाव और स्पष्टता जांच)...'
                  )}
                </span>
              </div>
            )}

            {aiTriage && (
              <div
                className={`p-4 rounded-2xl border border-t-4 space-y-2.5 text-xs ${
                  aiTriage.isBlurryOrUnclear || !aiTriage.isElectricalHazard
                    ? 'bg-amber-50/90 dark:bg-[#261906]/70 border-amber-300 dark:border-[#FF9C00]/50 border-t-[#FF9C00]'
                    : 'bg-gradient-to-br from-blue-50/85 to-white dark:from-[#0A2252]/80 dark:to-[#041029] border-blue-200 dark:border-[#0064FE]/50 border-t-[#0064FE]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-bold text-[#011C4A] dark:text-white">
                    <Sparkles className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA]" />
                    <span>
                      {t('AI Photo Triage Assistant (Advisory Only)', 'AI फ़ोटो सहायता (केवल सुझाव)')}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[11px] uppercase text-[#0064FE] dark:text-[#60A5FA]">
                    {aiTriage.confidence} {t('confidence', 'विश्वसनीयता')}
                  </span>
                </div>

                {(aiTriage.isBlurryOrUnclear || !aiTriage.isElectricalHazard) && (
                  <div className="p-2.5 rounded-lg bg-[#FF6500]/10 border border-[#FF6500]/35 text-[#9A3412] dark:text-orange-200 font-semibold">
                    {aiTriage.isBlurryOrUnclear
                      ? t(
                          'Photo appears blurry or distant — consider retaking safely from 10m+ away.',
                          'फ़ोटो धुंधली या बहुत दूर लग रही है — कृपया 10 मीटर+ सुरक्षित दूरी से साफ़ फ़ोटो लें।'
                        )
                      : t(
                          'AI could not clearly confirm electrical equipment in this image. Please verify before submitting.',
                          'AI को इस फ़ोटो में स्पष्ट बिजली उपकरण नहीं दिखा। कृपया भेजने से पहले जांचें।'
                        )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-slate-700 dark:text-slate-200">
                    {t('Suggested:', 'सुझाव:')}{' '}
                    <strong className="text-[#011C4A] dark:text-white">
                      {lang === 'hi'
                        ? HAZARD_CATEGORIES[aiTriage.suggestedCategory].labelHi
                        : HAZARD_CATEGORIES[aiTriage.suggestedCategory].label}
                    </strong>{' '}
                    ({aiTriage.suggestedSeverity})
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory(aiTriage.suggestedCategory);
                      setSeverity(aiTriage.suggestedSeverity);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#0064FE] hover:bg-[#0052D4] text-white font-semibold cursor-pointer"
                  >
                    {t('Apply AI Suggestion', 'AI सुझाव लागू करें')}
                  </button>
                </div>

                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>{t('Safety Advice:', 'सुरक्षा सलाह:')}</strong>{' '}
                  {lang === 'hi' ? aiTriage.safetyAdviceHi : aiTriage.safetyAdviceEn}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t(
                    'Note: AI never claims whether a wire is live or dead. Operations Admin confirms final triage.',
                    'नोट: कोई भी AI यह नहीं बता सकता कि तार में करंट है या नहीं। अंतिम जांच एडमिन करते हैं।'
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Privacy & Safety Confirmation */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-[#1E3A73]/60">
            <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Lock className="w-4 h-4 text-[#0064FE] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Privacy protection:</strong> CIRKITSHIELD rounds coordinates
                and never displays citizen names, phone numbers, or personal
                identifiers on public maps or tracking pages.
              </span>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73]/80 cursor-pointer">
              <input
                type="checkbox"
                checked={safetyConfirmed}
                onChange={(e) => setSafetyConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0064FE]"
              />
              <span className="text-xs sm:text-sm text-[#011C4A] dark:text-slate-200 leading-snug">
                I confirm I observed this hazard from at least 10 meters away and did not
                touch or attempt to move any wire or electrical equipment.
              </span>
            </label>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FF6500]/10 border border-[#FF6500]/40 text-xs sm:text-sm font-medium text-[#011C4A] dark:text-orange-200 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-[#FF6500] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {liveDuplicate
                ? `Duplicate blocked (${liveDuplicate.report.trackingCode} already active)`
                : 'Auto-checks nearby active reports to prevent duplicates'}
            </span>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-white rounded-xl transition-colors cursor-pointer shadow-xs disabled:opacity-60 ${
                liveDuplicate
                  ? 'bg-[#FF6500] hover:bg-[#E05900]'
                  : 'bg-[#0064FE] hover:bg-[#0052D4]'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Submitting &amp; Verifying...</span>
                </>
              ) : liveDuplicate ? (
                'Duplicate Reported — Check Above'
              ) : (
                'Submit Hazard Report'
              )}
            </button>
          </div>
        </form>

        {/* Interactive Leaflet Map Pin Placement Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73]/80 border-t-4 border-t-[#FF9C00] rounded-2xl p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#011C4A] dark:text-white inline-flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-[#FF9C00]/15 text-[#D97706] dark:text-[#FF9C00] flex items-center justify-center">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>
                  {mapScope === 'bhilai'
                    ? t('Bhilai Street Pin Picker', 'भिलाई सड़क पिन पिकर')
                    : t('Pan-India Leaflet Pin Picker', 'भारत लाइव मानचित्र पिन पिकर')}
                </span>
              </h2>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {location.lat.toFixed(4)}°N, {location.lng.toFixed(4)}°E
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {location.city ? `${location.city}, ${location.state}` : location.state}
              {location.pinCode ? ` · PIN ${location.pinCode}` : ''}.{' '}
              {t(
                'Click on the street map or drag the orange pin to adjust exact hazard spot.',
                'सही स्थान चुनने के लिए मानचित्र पर क्लिक करें या नारंगी पिन खींचें।'
              )}
            </p>
            <LeafletPinPicker
              lat={location.lat}
              lng={location.lng}
              scope={mapScope}
              nearbyReports={reports}
              onLocationPick={(coords) =>
                setLocation((prev) => ({
                  ...prev,
                  lat: coords.lat,
                  lng: coords.lng,
                  xPct: coords.xPct,
                  yPct: coords.yPct,
                }))
              }
              heightClass="h-[380px]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
