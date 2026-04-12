import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Save, Loader2, FileText, Plus, Trash2, Clipboard, Activity, Stethoscope, Pill, Download, Share2, Shield, ShieldCheck, Mic, MicOff, Sparkles, AlertCircle, Globe } from 'lucide-react';
import { db, collection, addDoc, Timestamp, handleFirestoreError, OperationType, query, where, getDocs, orderBy, limit, logAudit } from '../firebase';
import { Appointment, MedicalRecord, Prescription } from '../types';
import { SignatureService, SignatureResult } from '../services/SignatureService';
import { AIScribeService } from '../services/AIScribeService';
import { ClinicalSupportService, CDSResult } from '../services/ClinicalSupportService';
import { RNDSService } from '../services/RNDSService';

interface MedicalRecordModalProps {
  appointment: Appointment;
  onClose: () => void;
}

export function MedicalRecordModal({ appointment, onClose }: MedicalRecordModalProps) {
  const [activeTab, setActiveTab] = useState<'anamnesis' | 'exam' | 'conduct' | 'prescription'>('anamnesis');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [history, setHistory] = useState<MedicalRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const [formData, setFormData] = useState({
    anamnesis: '',
    physicalExam: '',
    diagnosis: '',
    conduct: '',
  });

  const [medications, setMedications] = useState<{ name: string; dosage: string; instructions: string }[]>([]);
  const [newMed, setNewMed] = useState({ name: '', dosage: '', instructions: '' });
  const [isSigning, setIsSigning] = useState(false);
  const [digitalSignature, setDigitalSignature] = useState<SignatureResult | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [recognition, setRecognition] = useState<any>(null);
  const [cdsResult, setCdsResult] = useState<CDSResult | null>(null);
  const [isAnalyzingSafety, setIsAnalyzingSafety] = useState(false);
  const [isSyncingRNDS, setIsSyncingRNDS] = useState(false);
  const [rndsStatus, setRndsStatus] = useState<'synced' | 'pending' | 'failed'>('pending');

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'pt-BR';

      rec.onresult = (event: any) => {
        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setTranscript(currentTranscript);
      };

      setRecognition(rec);
    }
  }, []);

  const toggleRecording = () => {
    if (!recognition) {
      alert('Seu navegador não suporta reconhecimento de voz.');
      return;
    }

    if (isRecording) {
      recognition.stop();
      setIsRecording(false);
      handleProcessAI();
    } else {
      setTranscript('');
      recognition.start();
      setIsRecording(true);
    }
  };

  const handleProcessAI = async () => {
    if (!transcript) return;
    setIsProcessingAI(true);
    try {
      const result = await AIScribeService.processConsultation(transcript);
      setFormData({
        anamnesis: result.anamnesis,
        physicalExam: result.physicalExam,
        diagnosis: result.diagnosis,
        conduct: result.conduct,
      });
      
      await logAudit(
        'AI_SCRIBE_PROCESS',
        appointment.id,
        'medical_record',
        `Prontuário gerado via IA Scribe para o paciente ${appointment.patientName}`
      );
    } catch (error) {
      console.error('AI Scribe Error:', error);
    } finally {
      setIsProcessingAI(false);
    }
  };

  const handleSafetyCheck = async () => {
    if (medications.length === 0) return;
    setIsAnalyzingSafety(true);
    try {
      const result = await ClinicalSupportService.analyzeSafety(
        medications.map(m => ({ name: m.name, dosage: m.dosage })),
        formData.anamnesis,
        history.map(h => h.diagnosis).join(', ')
      );
      setCdsResult(result);
      
      await logAudit(
        'CLINICAL_SAFETY_CHECK',
        appointment.id,
        'medical_record',
        `Verificação de segurança clínica realizada para o paciente ${appointment.patientName}`
      );
    } catch (error) {
      console.error('CDS Error:', error);
    } finally {
      setIsAnalyzingSafety(false);
    }
  };

  const handleRNDSSync = async () => {
    setIsSyncingRNDS(true);
    try {
      const tempRecord: MedicalRecord = {
        id: 'temp',
        tenantId: window.location.hostname,
        patientUid: appointment.patientUid,
        doctorId: appointment.doctorId,
        doctorName: appointment.doctorName,
        appointmentId: appointment.id,
        date: appointment.date,
        ...formData,
        createdAt: Timestamp.now()
      };

      const result = await RNDSService.syncMedicalRecord(tempRecord);
      if (result.success) {
        setRndsStatus('synced');
        await logAudit(
          'RNDS_SYNC_SUCCESS',
          appointment.id,
          'medical_record',
          `Prontuário sincronizado com a RNDS (DocID: ${result.documentId})`
        );
      } else {
        setRndsStatus('failed');
      }
    } catch (error) {
      console.error('RNDS Sync failed:', error);
      setRndsStatus('failed');
    } finally {
      setIsSyncingRNDS(false);
    }
  };

  useEffect(() => {
    const fetchHistory = async () => {
      setIsLoadingHistory(true);
      try {
        const q = query(
          collection(db, 'medical_records'),
          where('patientUid', '==', appointment.patientUid),
          orderBy('createdAt', 'desc'),
          limit(5)
        );
        const snapshot = await getDocs(q);
        setHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MedicalRecord)));
      } catch (error) {
        console.error('Error fetching history:', error);
      } finally {
        setIsLoadingHistory(false);
      }
    };
    fetchHistory();
  }, [appointment.patientUid]);

  const handleAddMedication = () => {
    if (newMed.name && newMed.dosage) {
      setMedications([...medications, newMed]);
      setNewMed({ name: '', dosage: '', instructions: '' });
      // Reset signature if prescription changes
      setDigitalSignature(null);
    }
  };

  const handleSignPrescription = async () => {
    if (medications.length === 0) return;
    setIsSigning(true);
    try {
      const content = medications.map(m => `${m.name} - ${m.dosage}`).join('\n');
      const result = await SignatureService.signDocument(content, appointment.doctorName);
      setDigitalSignature(result);
      
      await logAudit(
        'SIGN_PRESCRIPTION',
        appointment.id,
        'prescription',
        `Prescrição assinada digitalmente (ICP-Brasil) para o paciente ${appointment.patientName}`
      );
    } catch (error) {
      console.error('Error signing document:', error);
    } finally {
      setIsSigning(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const tenantId = window.location.hostname;
      
      // 1. Save Medical Record
      const recordData = {
        tenantId,
        patientUid: appointment.patientUid,
        doctorId: appointment.doctorId,
        doctorName: appointment.doctorName,
        appointmentId: appointment.id,
        date: appointment.date,
        ...formData,
        createdAt: Timestamp.now()
      };
      const recordRef = await addDoc(collection(db, 'medical_records'), recordData);
      
      // Audit Log
      await logAudit(
        'CREATE_MEDICAL_RECORD',
        recordRef.id,
        'medical_record',
        `Prontuário criado para o paciente ${appointment.patientName}`
      );

      // 2. Save Prescription if exists
      if (medications.length > 0) {
        const prescriptionData = {
          tenantId,
          patientUid: appointment.patientUid,
          doctorId: appointment.doctorId,
          doctorName: appointment.doctorName,
          appointmentId: appointment.id,
          date: appointment.date,
          medications,
          digitalSignature: digitalSignature ? {
            signedAt: digitalSignature.signedAt,
            hash: digitalSignature.hash
          } : undefined,
          createdAt: Timestamp.now()
        };
        const prescriptionRef = await addDoc(collection(db, 'prescriptions'), prescriptionData);

        // Audit Log
        await logAudit(
          'CREATE_PRESCRIPTION',
          prescriptionRef.id,
          'prescription',
          `Prescrição criada para o paciente ${appointment.patientName}`
        );
      }

      onClose();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'medical_records');
    } finally {
      setIsSubmitting(false);
    }
  };

  const TabButton = ({ id, icon: Icon, label }: { id: typeof activeTab, icon: any, label: string }) => (
    <button
      type="button"
      onClick={() => setActiveTab(id)}
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
        activeTab === id ? 'bg-blue-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-100'
      }`}
    >
      <Icon size={16} />
      {label}
    </button>
  );

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative bg-white w-full max-w-5xl h-[90vh] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-blue-50/50">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200">
                <FileText size={24} />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">Prontuário Eletrônico (PEP)</h3>
                <p className="text-xs text-gray-500">Paciente: <span className="font-bold text-gray-700">{appointment.patientName}</span> • {appointment.date}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className={`flex items-center gap-3 px-4 py-2 rounded-2xl border transition-all ${
                isRecording ? 'bg-red-50 border-red-200 animate-pulse' : 'bg-white border-gray-100'
              }`}>
                {isRecording && (
                  <div className="flex items-center gap-2 mr-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-ping" />
                    <span className="text-[10px] font-bold text-red-600 uppercase tracking-widest">Ouvindo Consulta...</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={toggleRecording}
                  disabled={isProcessingAI}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    isRecording 
                      ? 'bg-red-600 text-white shadow-lg shadow-red-200' 
                      : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                  }`}
                >
                  {isProcessingAI ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Processando IA...
                    </>
                  ) : isRecording ? (
                    <>
                      <MicOff size={16} />
                      Finalizar Escriba
                    </>
                  ) : (
                    <>
                      <Mic size={16} />
                      Escriba IA (Ambient)
                    </>
                  )}
                </button>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-white rounded-full transition-colors">
                <X size={20} className="text-gray-400" />
              </button>
            </div>
          </div>

          <div className="flex-grow flex overflow-hidden">
            {/* Sidebar History */}
            <div className="w-72 border-r border-gray-100 bg-gray-50/50 overflow-y-auto p-6 space-y-6">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Histórico Recente</h4>
              {isLoadingHistory ? (
                <div className="flex justify-center py-8"><Loader2 className="animate-spin text-blue-600" /></div>
              ) : history.length > 0 ? (
                <div className="space-y-3">
                  {history.map(record => (
                    <div key={record.id} className="p-3 bg-white rounded-xl border border-gray-100 shadow-sm hover:border-blue-200 transition-all cursor-pointer group">
                      <p className="text-[10px] font-bold text-blue-600 mb-1">{record.date}</p>
                      <p className="text-xs font-bold text-gray-900 line-clamp-1">{record.diagnosis || 'Sem diagnóstico'}</p>
                      <p className="text-[10px] text-gray-500 mt-1 line-clamp-2">{record.conduct}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 text-center py-8">Nenhum histórico encontrado.</p>
              )}
            </div>

            {/* Main Form */}
            <form onSubmit={handleSubmit} className="flex-grow flex flex-col overflow-hidden">
              <div className="p-4 border-b border-gray-100 flex gap-2">
                <TabButton id="anamnesis" icon={Clipboard} label="Anamnese" />
                <TabButton id="exam" icon={Stethoscope} label="Exame Físico" />
                <TabButton id="conduct" icon={Activity} label="Diagnóstico/Conduta" />
                <TabButton id="prescription" icon={Pill} label="Prescrição" />
              </div>

              <div className="flex-grow overflow-y-auto p-8">
                <AnimatePresence mode="wait">
                  {activeTab === 'anamnesis' && (
                    <motion.div key="anamnesis" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">História da Doença Atual (HDA)</label>
                      <textarea
                        className="w-full p-6 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-[2rem] text-sm min-h-[300px] resize-none leading-relaxed"
                        placeholder="Descreva a queixa principal e evolução dos sintomas..."
                        value={formData.anamnesis}
                        onChange={(e) => setFormData({...formData, anamnesis: e.target.value})}
                      />
                    </motion.div>
                  )}

                  {activeTab === 'exam' && (
                    <motion.div key="exam" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Exame Físico / Sinais Vitais</label>
                      <textarea
                        className="w-full p-6 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-[2rem] text-sm min-h-[300px] resize-none leading-relaxed"
                        placeholder="PA, FC, FR, Temp, Peso, Altura e achados do exame físico..."
                        value={formData.physicalExam}
                        onChange={(e) => setFormData({...formData, physicalExam: e.target.value})}
                      />
                    </motion.div>
                  )}

                  {activeTab === 'conduct' && (
                    <motion.div key="conduct" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Hipótese Diagnóstica (CID-10)</label>
                        <input
                          type="text"
                          className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                          placeholder="Ex: I10 - Hipertensão essencial..."
                          value={formData.diagnosis}
                          onChange={(e) => setFormData({...formData, diagnosis: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Conduta e Orientações</label>
                        <textarea
                          className="w-full p-6 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-[2rem] text-sm min-h-[200px] resize-none leading-relaxed"
                          placeholder="Descreva o plano de tratamento e orientações ao paciente..."
                          value={formData.conduct}
                          onChange={(e) => setFormData({...formData, conduct: e.target.value})}
                        />
                      </div>
                    </motion.div>
                  )}

                      {activeTab === 'prescription' && (
                        <motion.div key="prescription" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                          {/* CDS Alerts Section */}
                          {(cdsResult || isAnalyzingSafety) && (
                            <div className="bg-amber-50 border border-amber-100 rounded-[2rem] p-6 space-y-4">
                              <div className="flex items-center justify-between">
                                <h4 className="text-sm font-bold text-amber-900 flex items-center gap-2">
                                  <ShieldCheck size={18} /> Suporte à Decisão Clínica (IA)
                                </h4>
                                {isAnalyzingSafety && <Loader2 size={16} className="animate-spin text-amber-600" />}
                              </div>
                              
                              {cdsResult?.alerts.map((alert, i) => (
                                <div key={i} className={`p-4 rounded-xl flex gap-3 ${
                                  alert.type === 'critical' ? 'bg-red-100 text-red-700 border border-red-200' :
                                  alert.type === 'warning' ? 'bg-amber-100 text-amber-700 border border-amber-200' :
                                  'bg-blue-100 text-blue-700 border border-blue-200'
                                }`}>
                                  <AlertCircle size={18} className="shrink-0" />
                                  <div>
                                    <p className="text-xs font-bold">{alert.message}</p>
                                    {alert.suggestion && <p className="text-[10px] mt-1 opacity-80">Sugestão: {alert.suggestion}</p>}
                                  </div>
                                </div>
                              ))}

                              {cdsResult?.recommendations.length ? (
                                <div className="space-y-2">
                                  <p className="text-[10px] font-bold text-amber-800 uppercase tracking-widest">Recomendações Baseadas em Evidências</p>
                                  <ul className="space-y-1">
                                    {cdsResult.recommendations.map((rec, i) => (
                                      <li key={i} className="text-xs text-amber-700 flex items-start gap-2">
                                        <div className="w-1 h-1 bg-amber-400 rounded-full mt-1.5" />
                                        {rec}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null}
                            </div>
                          )}

                          <div className="bg-blue-50/50 p-6 rounded-[2rem] border border-blue-100 space-y-4">
                            <div className="flex items-center justify-between">
                              <h4 className="text-sm font-bold text-blue-900 flex items-center gap-2">
                                <Plus size={18} /> Adicionar Medicamento
                              </h4>
                              <button
                                type="button"
                                onClick={handleSafetyCheck}
                                disabled={isAnalyzingSafety || medications.length === 0}
                                className="flex items-center gap-2 bg-white border border-blue-200 text-blue-600 px-4 py-2 rounded-xl text-[10px] font-bold hover:bg-blue-50 transition-all disabled:opacity-50"
                              >
                                <Sparkles size={14} /> Verificar Segurança (IA)
                              </button>
                            </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <input
                            type="text"
                            placeholder="Nome do Medicamento"
                            className="p-3 bg-white border-none rounded-xl text-sm shadow-sm"
                            value={newMed.name}
                            onChange={(e) => setNewMed({...newMed, name: e.target.value})}
                          />
                          <input
                            type="text"
                            placeholder="Posologia (Ex: 1 comprimido)"
                            className="p-3 bg-white border-none rounded-xl text-sm shadow-sm"
                            value={newMed.dosage}
                            onChange={(e) => setNewMed({...newMed, dosage: e.target.value})}
                          />
                          <input
                            type="text"
                            placeholder="Instruções (Ex: 12/12h por 7 dias)"
                            className="md:col-span-2 p-3 bg-white border-none rounded-xl text-sm shadow-sm"
                            value={newMed.instructions}
                            onChange={(e) => setNewMed({...newMed, instructions: e.target.value})}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleAddMedication}
                          className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
                        >
                          Adicionar à Receita
                        </button>
                      </div>

                      <div className="space-y-3">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Medicamentos Prescritos</label>
                        {medications.map((med, i) => (
                          <div key={i} className="flex items-center justify-between p-4 bg-white border border-gray-100 rounded-2xl shadow-sm group">
                            <div>
                              <p className="font-bold text-gray-900">{med.name} - {med.dosage}</p>
                              <p className="text-xs text-gray-500">{med.instructions}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setMedications(medications.filter((_, idx) => idx !== i))}
                              className="p-2 text-gray-300 hover:text-red-500 transition-colors"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        ))}
                        {medications.length === 0 && (
                          <div className="text-center py-12 border-2 border-dashed border-gray-100 rounded-[2rem]">
                            <p className="text-sm text-gray-400">Nenhum medicamento adicionado à receita.</p>
                          </div>
                        )}
                      </div>

                      {medications.length > 0 && (
                        <div className={`p-6 rounded-[2rem] border transition-all ${
                          digitalSignature 
                            ? 'bg-green-50 border-green-100' 
                            : 'bg-amber-50 border-amber-100'
                        }`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg ${
                                digitalSignature ? 'bg-green-600 text-white shadow-green-200' : 'bg-amber-500 text-white shadow-amber-200'
                              }`}>
                                {digitalSignature ? <ShieldCheck size={24} /> : <Shield size={24} />}
                              </div>
                              <div>
                                <h4 className={`text-sm font-bold ${digitalSignature ? 'text-green-900' : 'text-amber-900'}`}>
                                  {digitalSignature ? 'Prescrição Assinada' : 'Assinatura Pendente'}
                                </h4>
                                <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Padrão ICP-Brasil</p>
                              </div>
                            </div>
                            
                            {!digitalSignature ? (
                              <button
                                type="button"
                                onClick={handleSignPrescription}
                                disabled={isSigning}
                                className="px-6 py-3 bg-amber-600 text-white rounded-xl font-bold text-xs hover:bg-amber-700 transition-all shadow-lg shadow-amber-200 flex items-center gap-2"
                              >
                                {isSigning ? (
                                  <>
                                    <Loader2 size={16} className="animate-spin" />
                                    Assinando...
                                  </>
                                ) : (
                                  <>
                                    <Shield size={16} />
                                    Assinar Digitalmente
                                  </>
                                )}
                              </button>
                            ) : (
                              <div className="text-right">
                                <p className="text-[10px] font-mono text-green-600 bg-white px-2 py-1 rounded-md border border-green-100">
                                  HASH: {digitalSignature.hash.slice(0, 16)}...
                                </p>
                                <p className="text-[10px] text-gray-400 mt-1">Certificado: {digitalSignature.certificateId}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Footer */}
              <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex justify-between items-center">
                <div className="flex gap-2">
                  <button type="button" className="p-3 text-gray-400 hover:text-blue-600 hover:bg-white rounded-xl transition-all">
                    <Download size={20} />
                  </button>
                  <button type="button" className="p-3 text-gray-400 hover:text-blue-600 hover:bg-white rounded-xl transition-all">
                    <Share2 size={20} />
                  </button>
                  <button 
                    type="button" 
                    onClick={handleRNDSSync}
                    disabled={isSyncingRNDS || rndsStatus === 'synced'}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-bold transition-all ${
                      rndsStatus === 'synced' 
                        ? 'bg-green-50 text-green-600 border border-green-100' 
                        : 'bg-white border border-gray-100 text-gray-500 hover:text-blue-600 hover:border-blue-100'
                    }`}
                  >
                    {isSyncingRNDS ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />}
                    {rndsStatus === 'synced' ? 'Sincronizado RNDS' : 'Sincronizar RNDS'}
                  </button>
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-8 py-3 text-sm font-bold text-gray-500 hover:text-gray-700 transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-blue-600 text-white px-10 py-3 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-xl shadow-blue-100 disabled:opacity-50 flex items-center gap-2"
                  >
                    {isSubmitting ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                    {isSubmitting ? 'Salvando...' : 'Finalizar Atendimento'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
