import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Camera, CheckCircle2, FileText, Mic, Pause, Play, Plus, Square, Trash2, Upload } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusBadge } from '../../components/common/StatusBadge';
import { apiRequest } from '../../services/api';

type InputMode = 'text' | 'photo' | 'audio';

interface MedDraft {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export const AddMedicalRecordPage: React.FC<{ initialMode?: InputMode }> = ({ initialMode = 'text' }) => {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const tr = (en: string, bn: string) => (isBn ? bn : en);
  const navigate = useNavigate();
  const location = useLocation();
  const [nexaPrefillBanner, setNexaPrefillBanner] = useState(false);

  const [mode, setMode] = useState<InputMode>(initialMode);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // ── Mode A: Text Entry ──
  const [naturalText, setNaturalText] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [visitDate, setVisitDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [medicines, setMedicines] = useState<MedDraft[]>([]);
  const [allergyName, setAllergyName] = useState('');
  const [allergyReaction, setAllergyReaction] = useState('');
  const [testName, setTestName] = useState('');
  const [testResult, setTestResult] = useState('');
  const [followupTitle, setFollowupTitle] = useState('');
  const [followupDate, setFollowupDate] = useState('');
  const [parsedSuggestionBanner, setParsedSuggestionBanner] = useState(false);

  // ── Mode B: Photo / PDF ──
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docPreviewUrl, setDocPreviewUrl] = useState<string | null>(null);
  const [docType, setDocType] = useState('prescription');
  const [docHintText, setDocHintText] = useState('');
  const [uploadedDoc, setUploadedDoc] = useState<any>(null);
  const [extractedData, setExtractedData] = useState<any>(null);

  // ── Mode C: Audio & Voice ──
  const [audioLang, setAudioLang] = useState<'bn' | 'en'>(i18n.language === 'bn' ? 'bn' : 'en');
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [durationSec, setDurationSec] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [audioRecordId, setAudioRecordId] = useState<string | null>(null);
  const [audioExtracted, setAudioExtracted] = useState<any>(null);
  const [discontinuedMedName, setDiscontinuedMedName] = useState('');
  const [audioNewMedName, setAudioNewMedName] = useState('');
  const [audioNewMedDose, setAudioNewMedDose] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const speechRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (docPreviewUrl) URL.revokeObjectURL(docPreviewUrl);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [docPreviewUrl, audioUrl]);

  // Safe prefill from Nexa assistant (review & manual confirmation strictly required!)
  useEffect(() => {
    const pf = (location.state as any)?.nexaPrefill;
    if (!pf || typeof pf !== 'object') return;
    if (pf.hospital_name) setHospitalName(String(pf.hospital_name));
    if (pf.doctor_name) setDoctorName(String(pf.doctor_name));
    if (pf.visit_date) setVisitDate(String(pf.visit_date));
    if (pf.diagnosis) setDiagnosis(String(pf.diagnosis));
    if (pf.notes) setNotes(String(pf.notes));
    if (pf.allergy_name) setAllergyName(String(pf.allergy_name));
    if (pf.test_name) setTestName(String(pf.test_name));
    if (pf.medicine_name) {
      setMedicines([
        {
          name: String(pf.medicine_name),
          dosage: String(pf.dosage || ''),
          frequency: String(pf.frequency || ''),
          duration: String(pf.duration || ''),
        },
      ]);
      setReason((prev) => prev || `Add medicine: ${pf.medicine_name}`);
    }
    setNexaPrefillBanner(true);
  }, [location.state]);

  // ── Text Handlers ──
  const handleParseText = async () => {
    if (!naturalText.trim()) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await apiRequest('/records/parse-text', {
        method: 'POST',
        body: JSON.stringify({ text: naturalText, language: i18n.language === 'bn' ? 'bn' : 'en' }),
      });
      if (res.hospital_name) setHospitalName(res.hospital_name);
      if (res.doctor_name) setDoctorName(res.doctor_name);
      if (res.diagnosis) setDiagnosis(res.diagnosis);
      if (res.medicines?.length) {
        setMedicines(
          res.medicines.map((m: any) => ({
            name: m.name || '',
            dosage: m.dosage || '',
            frequency: m.frequency || '',
            duration: m.duration || '',
          }))
        );
      }
      if (!reason.trim()) setReason(naturalText.slice(0, 120));
      setNotes(naturalText);
      setParsedSuggestionBanner(true);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveTextVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      await apiRequest('/visits', {
        method: 'POST',
        body: JSON.stringify({
          hospital_name: hospitalName || 'Patient Reported',
          doctor_name: doctorName || null,
          visit_date: visitDate,
          reason_for_visit: reason || naturalText || 'Medical record entry',
          diagnosis: diagnosis || null,
          clinical_notes: notes || null,
          original_text: naturalText || notes || null,
          language: i18n.language === 'bn' ? 'bn' : 'en',
          source_type: 'text',
          medicines: medicines.filter((m) => m.name.trim()),
          allergies: allergyName.trim()
            ? [{ allergen: allergyName.trim(), reaction: allergyReaction || null, severity: 'unknown' }]
            : [],
          investigations: testName.trim()
            ? [
                {
                  test_name: testName.trim(),
                  ordered_date: visitDate,
                  status: 'completed',
                  results: testResult.trim()
                    ? [{ parameter_name: testName.trim(), result_value: testResult.trim() }]
                    : [],
                },
              ]
            : [],
          followup_title: followupTitle || null,
          followup_due_date: followupDate || null,
        }),
      });
      setStatusMsg(
        tr(
          'Medical record saved to PostgreSQL and Geniffy patient memory.',
          'চিকিৎসা নথি PostgreSQL এবং Geniffy রোগী স্মৃতিতে সংরক্ষিত হয়েছে।'
        )
      );
      setTimeout(() => navigate('/patient/journey'), 900);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ── Photo/PDF Handlers ──
  const handleFileSelected = (file: File | null) => {
    setDocFile(file);
    setUploadedDoc(null);
    setExtractedData(null);
    if (docPreviewUrl) URL.revokeObjectURL(docPreviewUrl);
    if (file) {
      setDocPreviewUrl(URL.createObjectURL(file));
    } else {
      setDocPreviewUrl(null);
    }
  };

  const handleUploadAndExtract = async () => {
    if (!docFile) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      fd.append('document_type', docType);
      const doc = await apiRequest('/documents/upload', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setUploadedDoc(doc);

      const ext = await apiRequest(`/documents/${doc.id}/extract`, {
        method: 'POST',
        body: JSON.stringify({ hint_text: docHintText || null }),
      });
      setExtractedData(ext.extracted_json);
      setHospitalName(ext.extracted_json.hospital_name || '');
      setDoctorName(ext.extracted_json.doctor_name || '');
      setDiagnosis(ext.extracted_json.diagnosis || '');
      setVisitDate(ext.extracted_json.visit_date || new Date().toISOString().slice(0, 10));
      setMedicines(
        (ext.extracted_json.medicines || []).map((m: any) => ({
          name: m.name || '',
          dosage: m.dosage || '',
          frequency: m.frequency || '',
          duration: m.duration || '',
        }))
      );
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadedDoc) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await apiRequest(`/documents/${uploadedDoc.id}/confirm`, {
        method: 'POST',
        body: JSON.stringify({
          hospital_name: hospitalName || 'Uploaded Document Source',
          visit_date: visitDate,
          doctor_name: doctorName || null,
          reason_for_visit: reason || `Confirmed ${docType}: ${uploadedDoc.file_name}`,
          diagnosis: diagnosis || null,
          clinical_notes: notes || docHintText || null,
          medicines: medicines.filter((m) => m.name.trim()),
          allergies: allergyName.trim()
            ? [{ allergen: allergyName.trim(), reaction: allergyReaction || null, severity: 'unknown' }]
            : [],
          investigations: testName.trim()
            ? [
                {
                  test_name: testName.trim(),
                  ordered_date: visitDate,
                  status: 'completed',
                  results: testResult.trim()
                    ? [{ parameter_name: testName.trim(), result_value: testResult.trim() }]
                    : [],
                },
              ]
            : [],
        }),
      });
      setStatusMsg(
        tr(
          'Document reviewed, confirmed, and saved to structured history & Geniffy memory.',
          'নথিটি পর্যালোচনা ও নিশ্চিত করে কাঠামোবদ্ধ ইতিহাস এবং Geniffy স্মৃতিতে সংরক্ষিত হয়েছে।'
        )
      );
      setTimeout(() => navigate('/patient/documents'), 900);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ── Audio Handlers ──
  const startRecording = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mr.start(500);
      mediaRecorderRef.current = mr;
      setRecordingState('recording');
      setDurationSec(0);
      timerRef.current = window.setInterval(() => setDurationSec((s) => s + 1), 1000);

      // Optional browser speech recognition for live Bengali/English transcription
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = audioLang === 'bn' ? 'bn-IN' : 'en-US';
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event: any) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + ' ';
          }
          setTranscript(combined.trim());
        };
        rec.start();
        speechRef.current = rec;
      }
    } catch (err: any) {
      setErrorMsg(
        tr(
          'Microphone unavailable or permission denied. You can still upload an audio file below.',
          'মাইক্রোফোন পাওয়া যায়নি বা অনুমতি দেওয়া হয়নি। আপনি নিচে থেকে অডিও ফাইল আপলোড করতে পারেন।'
        )
      );
    }
  };

  const pauseOrResumeRecording = () => {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    if (recordingState === 'recording' && mr.state === 'recording') {
      mr.pause();
      setRecordingState('paused');
      if (timerRef.current) window.clearInterval(timerRef.current);
    } else if (recordingState === 'paused' && mr.state === 'paused') {
      mr.resume();
      setRecordingState('recording');
      timerRef.current = window.setInterval(() => setDurationSec((s) => s + 1), 1000);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (speechRef.current) {
      try {
        speechRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (timerRef.current) window.clearInterval(timerRef.current);
    setRecordingState('idle');
  };

  const handleAudioFileUpload = (file: File | null) => {
    if (!file) return;
    setAudioBlob(file);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(URL.createObjectURL(file));
  };

  const handleUploadAndTranscribe = async () => {
    if (!audioBlob && !transcript.trim()) {
      setErrorMsg(tr('Record or upload audio first.', 'প্রথমে অডিও রেকর্ড বা আপলোড করুন।'));
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const fileToSend =
        audioBlob instanceof File
          ? audioBlob
          : new File([audioBlob || new Blob(['placeholder'], { type: 'audio/webm' })], 'voice-note.webm', {
              type: 'audio/webm',
            });
      const fd = new FormData();
      fd.append('file', fileToSend);
      fd.append('language', audioLang);
      fd.append('duration_seconds', String(durationSec));
      if (transcript.trim()) fd.append('provided_transcript', transcript.trim());

      const uploaded = await apiRequest('/audio/upload', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setAudioRecordId(uploaded.id);

      const trans = await apiRequest('/audio/transcribe', {
        method: 'POST',
        body: JSON.stringify({
          audio_record_id: uploaded.id,
          provided_transcript: transcript.trim() || null,
          language: audioLang,
        }),
      });
      if (trans.transcript_text) setTranscript(trans.transcript_text);
      setAudioExtracted(trans.extracted_json);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioRecordId) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await apiRequest('/audio/confirm', {
        method: 'POST',
        body: JSON.stringify({
          audio_record_id: audioRecordId,
          edited_transcript: transcript,
          hospital_name: hospitalName || 'Patient Voice Update',
          visit_date: visitDate,
          reason_for_visit: reason || 'Voice-recorded medical update',
          medicines: audioNewMedName.trim()
            ? [{ name: audioNewMedName.trim(), dosage: audioNewMedDose || null, status: 'patient_reported' }]
            : [],
          discontinued_medicine_name: discontinuedMedName || null,
        }),
      });
      setStatusMsg(
        tr(
          'Voice note confirmed and saved to PostgreSQL & Geniffy memory.',
          'ভয়েস নোট নিশ্চিত করে PostgreSQL ও Geniffy স্মৃতিতে সংরক্ষিত হয়েছে।'
        )
      );
      setTimeout(() => navigate('/patient/journey'), 900);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#2F4A3A] dark:text-white">{t('nav.addRecord')}</h1>
          <p className="mt-1 text-xs text-[#625749] dark:text-[#D8C8B4]">
            {tr(
              'All three input methods preserve source provenance and require your confirmation before becoming medical memory.',
              'তিনটি ইনপুট পদ্ধতিই তথ্যের উৎস সংরক্ষণ করে এবং চিকিৎসা স্মৃতি হিসেবে যুক্ত হওয়ার আগে আপনার নিশ্চিতকরণ প্রয়োজন।'
            )}
          </p>
        </div>

        {nexaPrefillBanner && (
          <div className="ml-cat-share rounded-xl border border-[#B89555]/55 px-4 py-3 text-xs font-medium text-[#2F4A3A] dark:text-[#F5EFE4]">
            <strong>{tr('Pre-filled by Nexa:', 'Nexa দ্বারা পূরণকৃত:')}</strong>{' '}
            {tr(
              'Please review every field carefully and click Save yourself. Nothing is saved automatically.',
              'অনুগ্রহ করে প্রতিটি তথ্য ভালোভাবে যাচাই করে নিজে সংরক্ষণ করুন। কোনো কিছুই স্বয়ংক্রিয়ভাবে সংরক্ষিত হয় না।'
            )}
          </div>
        )}

        {/* 3 Mode Selector */}
        <div className="grid gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3.5 text-sm font-semibold transition ${
              mode === 'text'
                ? 'border-[#D6B878] bg-gradient-to-r from-[#2F4A3A] to-[#566A42] text-[#F5EFE4] shadow-sm'
                : 'ml-cat-consultation text-[#2F4A3A] hover:border-[#B89555] dark:text-[#D8C8B4]'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>{t('patient.textMode')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('photo')}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3.5 text-sm font-semibold transition ${
              mode === 'photo'
                ? 'border-[#D6B878] bg-gradient-to-r from-[#2F4A3A] to-[#B89555] text-[#F5EFE4] shadow-sm'
                : 'ml-cat-investigation text-[#414D2F] hover:border-[#B89555] dark:text-[#D8C8B4]'
            }`}
          >
            <Camera className="h-4 w-4" />
            <span>{t('patient.photoMode')}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('audio')}
            className={`flex items-center justify-center gap-2 rounded-xl border p-3.5 text-sm font-semibold transition ${
              mode === 'audio'
                ? 'border-[#D6B878] bg-gradient-to-r from-[#414D2F] to-[#B87962] text-[#F5EFE4] shadow-sm'
                : 'ml-cat-followup text-[#414D2F] hover:border-[#B89555] dark:text-[#D8C8B4]'
            }`}
          >
            <Mic className="h-4 w-4" />
            <span>{t('patient.audioMode')}</span>
          </button>
        </div>

        {statusMsg && (
          <div className="ml-cat-medicine flex items-center gap-2 rounded-xl border border-[#566A42]/45 p-4 text-sm text-[#2F4A3A] dark:text-[#F5EFE4]">
            <CheckCircle2 className="h-5 w-5 text-[#566A42] dark:text-[#D6B878]" />
            <span>{statusMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="ml-cat-allergy rounded-xl border border-[#B87962]/50 p-4 text-sm text-[#5E3528] dark:text-[#E7C6B9]">
            {errorMsg}
          </div>
        )}

        {/* MODE A: TEXT */}
        {mode === 'text' && (
          <form onSubmit={handleSaveTextVisit} className="card-surface ml-cat-consultation space-y-5 p-6">
            <div className="ml-cat-investigation rounded-xl border border-[#B89555]/45 p-4">
              <label className="mb-1.5 block text-xs font-semibold text-[#2F4A3A] dark:text-[#E7D3A3]">
                {tr(
                  'Natural-Language Medical Note (English or বাংলা)',
                  'সহজ ভাষায় চিকিৎসা নোট (ইংরেজি বা বাংলা)'
                )}
              </label>
              <textarea
                rows={3}
                value={naturalText}
                onChange={(e) => setNaturalText(e.target.value)}
                placeholder={tr(
                  'e.g. "Visited Baruipur Hospital yesterday. Dr. Sen prescribed Tab Paracetamol 650 mg."',
                  'যেমন "গতকাল Baruipur Hospital-এ গিয়েছিলাম। ডা. সেন Tab Paracetamol 650 mg দিয়েছেন।"'
                )}
                className="input-field"
              />
              <div className="mt-2 flex items-center justify-between">
                <button type="button" onClick={handleParseText} disabled={busy} className="btn-secondary text-xs">
                  {t('patient.parseTextBtn')}
                </button>
                {parsedSuggestionBanner && <StatusBadge status="ai_extracted_pending" />}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium">{t('common.date')}</label>
                <input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{t('common.hospital')}</label>
                <input required value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} placeholder={tr('e.g. Baruipur Hospital', 'যেমন Baruipur Hospital')} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{t('common.doctor')}</label>
                <input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} placeholder={tr('Dr. ...', 'ডা. ...')} className="input-field" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">{tr('Reason for Visit', 'পরিদর্শনের কারণ')}</label>
                <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder={tr('Fever, follow-up, lab check...', 'জ্বর, ফলো-আপ, ল্যাব পরীক্ষা...')} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{tr('Diagnosis (if known)', 'রোগ নির্ণয় (জানা থাকলে)')}</label>
                <input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="input-field" />
              </div>
            </div>

            {/* Medicines list */}
            <div className="space-y-2 border-t border-[#566A42]/30 pt-4 dark:border-[#9B8D7A]/30">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-[#566A42] dark:text-[#D6B878]">{tr('Medicines', 'ওষুধসমূহ')}</span>
                <button
                  type="button"
                  onClick={() => setMedicines([...medicines, { name: '', dosage: '', frequency: '', duration: '' }])}
                  className="btn-secondary py-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> {tr('Add Medicine', 'ওষুধ যোগ করুন')}
                </button>
              </div>
              {medicines.map((m, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-5">
                  <input placeholder={tr('Medicine', 'ওষুধের নাম')} value={m.name} onChange={(e) => {
                    const copy = [...medicines]; copy[idx].name = e.target.value; setMedicines(copy);
                  }} className="input-field sm:col-span-2" />
                  <input placeholder={tr('Dosage (650 mg)', 'মাত্রা (650 mg)')} value={m.dosage} onChange={(e) => {
                    const copy = [...medicines]; copy[idx].dosage = e.target.value; setMedicines(copy);
                  }} className="input-field" />
                  <input placeholder={tr('Frequency', 'সেবনবিধি')} value={m.frequency} onChange={(e) => {
                    const copy = [...medicines]; copy[idx].frequency = e.target.value; setMedicines(copy);
                  }} className="input-field" />
                  <button
                    type="button"
                    onClick={() => setMedicines(medicines.filter((_, i) => i !== idx))}
                    aria-label={tr('Remove medicine', 'ওষুধ সরান')}
                    className="btn-secondary text-[#5E3528]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid gap-4 border-t border-[#B89555]/30 pt-4 sm:grid-cols-2 dark:border-[#9B8D7A]/30">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5E3528] dark:text-[#E7C6B9]">{tr('Allergy (if any)', 'অ্যালার্জি (যদি থাকে)')}</label>
                <input value={allergyName} onChange={(e) => setAllergyName(e.target.value)} placeholder={tr('e.g. Penicillin', 'যেমন Penicillin')} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5E3528] dark:text-[#E7C6B9]">{tr('Allergy Reaction', 'অ্যালার্জির প্রতিক্রিয়া')}</label>
                <input value={allergyReaction} onChange={(e) => setAllergyReaction(e.target.value)} placeholder={tr('e.g. Skin rash', 'যেমন ত্বকে র‍্যাশ')} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#6B542D] dark:text-[#E7D3A3]">{tr('Investigation / Lab Test', 'পরীক্ষা-নিরীক্ষা / ল্যাব টেস্ট')}</label>
                <input value={testName} onChange={(e) => setTestName(e.target.value)} placeholder={tr('e.g. CBC', 'যেমন CBC')} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#6B542D] dark:text-[#E7D3A3]">{tr('Result Summary', 'ফলাফলের সারসংক্ষেপ')}</label>
                <input value={testResult} onChange={(e) => setTestResult(e.target.value)} placeholder={tr('e.g. Hb 12.1 g/dL', 'যেমন Hb 12.1 g/dL')} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{tr('Follow-up Title', 'ফলো-আপের শিরোনাম')}</label>
                <input value={followupTitle} onChange={(e) => setFollowupTitle(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">{tr('Follow-up Date', 'ফলো-আপের তারিখ')}</label>
                <input type="date" value={followupDate} onChange={(e) => setFollowupDate(e.target.value)} className="input-field" />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">{tr('Additional Notes', 'অতিরিক্ত নোট')}</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field" />
            </div>

            <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
              {busy ? t('common.loading') : t('common.confirm')}
            </button>
          </form>
        )}

        {/* MODE B: PHOTO / PDF */}
        {mode === 'photo' && (
          <div className="card-surface ml-cat-investigation space-y-5 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">{tr('Document Type', 'নথির ধরন')}</label>
                <select value={docType} onChange={(e) => setDocType(e.target.value)} className="input-field">
                  <option value="prescription">{tr('Prescription', 'প্রেসক্রিপশন')}</option>
                  <option value="lab_report">{tr('Laboratory Report', 'ল্যাবরেটরি রিপোর্ট')}</option>
                  <option value="discharge_summary">{tr('Discharge Summary', 'ডিসচার্জ সারসংক্ষেপ')}</option>
                  <option value="diagnostic_report">{tr('Diagnostic Report', 'ডায়াগনস্টিক রিপোর্ট')}</option>
                  <option value="medical_certificate">{tr('Medical Certificate', 'চিকিৎসা সনদ')}</option>
                  <option value="other">{tr('Other', 'অন্যান্য')}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  {tr('Upload JPG, PNG, or PDF (or Camera)', 'JPG, PNG বা PDF আপলোড করুন (অথবা ক্যামেরা)')}
                </label>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  capture="environment"
                  onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
                  className="input-field text-xs"
                />
              </div>
            </div>

            {docPreviewUrl && docFile && (
              <div className="rounded-lg border border-[#B89555]/45 bg-[#F5EFE4]/70 p-3 dark:border-[#9B8D7A]/30">
                <div className="mb-2 text-xs font-semibold">{tr('Document Preview:', 'নথির পূর্বরূপ:')} {docFile.name}</div>
                {docFile.type === 'application/pdf' ? (
                  <iframe src={docPreviewUrl} title={tr('PDF Preview', 'PDF পূর্বরূপ')} className="h-64 w-full rounded border" />
                ) : (
                  <img src={docPreviewUrl} alt={tr('Document preview', 'নথির পূর্বরূপ')} className="max-h-64 rounded object-contain" />
                )}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium">
                {tr(
                  'Optional OCR / Text Hint (useful when running offline without Gemini/OCR key)',
                  'ঐচ্ছিক OCR / লেখা ইঙ্গিত (Gemini/OCR কী ছাড়া অফলাইনে ব্যবহারের জন্য সহায়ক)'
                )}
              </label>
              <textarea
                rows={2}
                value={docHintText}
                onChange={(e) => setDocHintText(e.target.value)}
                placeholder={tr(
                  'e.g. Hospital: SSKM Hospital | Dr. Chatterjee | Tab Paracetamol 650 mg',
                  'যেমন হাসপাতাল: SSKM Hospital | ডা. চ্যাটার্জি | Tab Paracetamol 650 mg'
                )}
                className="input-field"
              />
            </div>

            <button type="button" onClick={handleUploadAndExtract} disabled={!docFile || busy} className="btn-primary">
              <Upload className="h-4 w-4" />
              <span>{t('patient.uploadDocBtn')}</span>
            </button>

            {extractedData && (
              <form onSubmit={handleConfirmDocument} className="space-y-4 border-t border-[#B89555]/35 pt-5 dark:border-[#9B8D7A]/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold">{tr('Extraction Review Screen', 'উদ্ধৃত তথ্য পর্যালোচনা পর্দা')}</div>
                  <StatusBadge status="ai_extracted_pending" />
                </div>
                {extractedData.extraction_note && (
                  <p className="rounded-lg bg-[#F5EFE4]/85 p-3 text-xs text-[#494035] dark:bg-[#332C24]/40 dark:text-[#D8C8B4]">
                    {extractedData.extraction_note}
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-3">
                  <input required placeholder={tr('Hospital Name', 'হাসপাতালের নাম')} value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} className="input-field" />
                  <input type="date" required value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="input-field" />
                  <input placeholder={tr('Doctor Name', 'চিকিৎসকের নাম')} value={doctorName} onChange={(e) => setDoctorName(e.target.value)} className="input-field" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input placeholder={tr('Reason for visit', 'পরিদর্শনের কারণ')} value={reason} onChange={(e) => setReason(e.target.value)} className="input-field" />
                  <input placeholder={tr('Diagnosis', 'রোগ নির্ণয়')} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="input-field" />
                </div>
                <button type="submit" disabled={busy} className="btn-primary w-full">
                  {t('common.confirm')}
                </button>
              </form>
            )}
          </div>
        )}

        {/* MODE C: AUDIO / VOICE */}
        {mode === 'audio' && (
          <div className="card-surface ml-cat-followup space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <label className="mr-2 text-xs font-semibold">{tr('Voice Language:', 'ভয়েসের ভাষা:')}</label>
                <select value={audioLang} onChange={(e) => setAudioLang(e.target.value as 'bn' | 'en')} className="input-field inline-block w-auto">
                  <option value="bn">বাংলা (Bengali)</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div className="text-xs font-mono text-[#625749] dark:text-[#D6B878]">{tr('Duration:', 'সময়কাল:')} {durationSec}{tr('s', ' সে.')}</div>
            </div>

            <div className="flex flex-wrap gap-2">
              {recordingState === 'idle' ? (
                <button type="button" onClick={startRecording} className="btn-primary">
                  <Mic className="h-4 w-4" />
                  <span>{t('patient.startRecord')}</span>
                </button>
              ) : (
                <>
                  <button type="button" onClick={pauseOrResumeRecording} className="btn-secondary">
                    {recordingState === 'recording' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    <span>{recordingState === 'recording' ? t('patient.pauseRecord') : t('patient.resumeRecord')}</span>
                  </button>
                  <button type="button" onClick={stopRecording} className="btn-danger">
                    <Square className="h-4 w-4" />
                    <span>{t('patient.stopRecord')}</span>
                  </button>
                </>
              )}

              <label className="btn-secondary cursor-pointer">
                <Upload className="h-4 w-4" />
                <span>{tr('Upload Audio', 'অডিও আপলোড করুন')}</span>
                <input
                  type="file"
                  accept=".webm,.wav,.mp3,.m4a,.ogg"
                  className="hidden"
                  onChange={(e) => handleAudioFileUpload(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            {audioUrl && <audio controls src={audioUrl} className="w-full" />}

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {tr(
                  'Original Transcript (Editable — Bengali or English)',
                  'মূল ট্রান্সক্রিপ্ট (সম্পাদনাযোগ্য — বাংলা বা ইংরেজি)'
                )}
              </label>
              <textarea
                rows={3}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={tr(
                  'e.g. "গত সপ্তাহে হাসপাতালে গিয়েছিলাম। ডাক্তার আমাকে নতুন ওষুধ দিয়েছেন। আগের ওষুধটি বন্ধ করতে বলেছেন।"',
                  'যেমন "গত সপ্তাহে হাসপাতালে গিয়েছিলাম। ডাক্তার আমাকে নতুন ওষুধ দিয়েছেন। আগের ওষুধটি বন্ধ করতে বলেছেন।"'
                )}
                className="input-field"
              />
            </div>

            <button type="button" onClick={handleUploadAndTranscribe} disabled={busy} className="btn-primary">
              {t('patient.transcribeBtn')}
            </button>

            {audioExtracted && (
              <form onSubmit={handleConfirmAudio} className="space-y-4 border-t border-[#B89555]/35 pt-5 dark:border-[#9B8D7A]/30">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold">{tr('Review Extracted Voice Events', 'ভয়েস থেকে উদ্ধৃত তথ্য পর্যালোচনা করুন')}</div>
                  <StatusBadge status="ai_extracted_pending" />
                </div>
                {audioExtracted.medicine_changes?.length > 0 && (
                  <div className="ml-cat-allergy rounded-lg border border-[#B87962]/45 p-3 text-xs text-[#5E3528] dark:text-[#E7C6B9]">
                    {tr(
                      'Medicine change detected in speech. MedLedger never guesses medicine names — please specify the exact medicine names below if applicable.',
                      'কথোপকথনে ওষুধ পরিবর্তনের ইঙ্গিত পাওয়া গেছে। MedLedger কখনো ওষুধের নাম অনুমান করে না — প্রযোজ্য হলে নিচে সঠিক ওষুধের নাম লিখুন।'
                    )}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <input placeholder={tr('Hospital Name', 'হাসপাতালের নাম')} value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} className="input-field" />
                  <input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="input-field" />
                  <input placeholder={tr('Stopped / Discontinued Medicine (optional)', 'বন্ধ করা ওষুধের নাম (ঐচ্ছিক)')} value={discontinuedMedName} onChange={(e) => setDiscontinuedMedName(e.target.value)} className="input-field" />
                  <input placeholder={tr('New Medicine Name (optional)', 'নতুন ওষুধের নাম (ঐচ্ছিক)')} value={audioNewMedName} onChange={(e) => setAudioNewMedName(e.target.value)} className="input-field" />
                  <input placeholder={tr('New Medicine Dosage (optional)', 'নতুন ওষুধের মাত্রা (ঐচ্ছিক)')} value={audioNewMedDose} onChange={(e) => setAudioNewMedDose(e.target.value)} className="input-field" />
                </div>
                <button type="submit" disabled={busy} className="btn-primary w-full">
                  {t('common.confirm')}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
};
