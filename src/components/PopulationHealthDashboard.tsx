import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, TrendingUp, Users, Activity, ChevronRight, Search, Filter, ArrowLeft, Loader2, AlertTriangle, CheckCircle2, BrainCircuit } from 'lucide-react';
import { db, collection, getDocs, query, where, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile, MedicalRecord } from '../types';
import { RiskAnalysisService, PatientRiskProfile } from '../services/RiskAnalysisService';

export function PopulationHealthDashboard({ onBack }: { onBack: () => void }) {
  const [patients, setPatients] = useState<UserProfile[]>([]);
  const [riskProfiles, setRiskProfiles] = useState<PatientRiskProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch all patients
        const patientsSnapshot = await getDocs(query(collection(db, 'users'), where('role', '==', 'patient')));
        const patientsData = patientsSnapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
        setPatients(patientsData);

        // Fetch existing risk profiles
        const riskSnapshot = await getDocs(collection(db, 'patient_risk_profiles'));
        const riskData = riskSnapshot.docs.map(doc => doc.data() as PatientRiskProfile);
        setRiskProfiles(riskData);
      } catch (error) {
        console.error('Error fetching population data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const runFullAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const newProfiles: PatientRiskProfile[] = [];
      for (const patient of patients) {
        // Fetch last 5 records for each patient
        const recordsSnapshot = await getDocs(
          query(collection(db, 'medical_records'), where('patientUid', '==', patient.uid))
        );
        const records = recordsSnapshot.docs.map(doc => doc.data() as MedicalRecord);
        
        const profile = await RiskAnalysisService.analyzePatientRisk(patient, records);
        newProfiles.push(profile);
      }
      setRiskProfiles(newProfiles);
      // In a real app, we'd save these to Firestore
    } catch (error) {
      console.error('Analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const stats = {
    total: patients.length,
    highRisk: riskProfiles.filter(p => p.riskLevel === 'high' || p.riskLevel === 'critical').length,
    avgScore: riskProfiles.length > 0 
      ? riskProfiles.reduce((acc, p) => acc + p.riskScore, 0) / riskProfiles.length 
      : 0
  };

  const filteredProfiles = riskProfiles.filter(p => 
    p.patientName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex-grow flex items-center justify-center">
        <Loader2 className="animate-spin text-blue-600" size={48} />
      </div>
    );
  }

  return (
    <div className="flex-grow flex flex-col p-8 space-y-8 overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-3 hover:bg-white rounded-2xl transition-all text-gray-400 hover:text-blue-600">
            <ArrowLeft size={24} />
          </button>
          <div>
            <h2 className="text-3xl font-bold text-gray-900">Gestão de Saúde Populacional</h2>
            <p className="text-gray-500">Análise preditiva de risco e prevenção proativa</p>
          </div>
        </div>
        <button 
          onClick={runFullAnalysis}
          disabled={isAnalyzing}
          className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-xl shadow-blue-100 disabled:opacity-50"
        >
          {isAnalyzing ? <Loader2 className="animate-spin" size={20} /> : <BrainCircuit size={20} />}
          {isAnalyzing ? 'Analisando População...' : 'Executar Análise Global (IA)'}
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4">
            <Users size={24} />
          </div>
          <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Total de Pacientes</p>
          <h3 className="text-4xl font-black text-gray-900 mt-2">{stats.total}</h3>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
          <div className="w-12 h-12 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mb-4">
            <ShieldAlert size={24} />
          </div>
          <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Alto Risco / Crítico</p>
          <h3 className="text-4xl font-black text-red-600 mt-2">{stats.highRisk}</h3>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
          <div className="w-12 h-12 bg-green-50 text-green-600 rounded-2xl flex items-center justify-center mb-4">
            <TrendingUp size={24} />
          </div>
          <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Score Médio de Saúde</p>
          <h3 className="text-4xl font-black text-green-600 mt-2">{(100 - stats.avgScore).toFixed(1)}</h3>
        </div>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div className="relative w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text"
              placeholder="Buscar paciente por nome..."
              className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <button className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-gray-500 hover:bg-white rounded-xl transition-all">
              <Filter size={16} /> Filtrar Risco
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-50">
                <th className="px-8 py-6">Paciente</th>
                <th className="px-8 py-6">Nível de Risco</th>
                <th className="px-8 py-6">Score</th>
                <th className="px-8 py-6">Fatores de Risco</th>
                <th className="px-8 py-6 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredProfiles.map((profile) => (
                <tr key={profile.patientUid} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="px-8 py-6">
                    <p className="font-bold text-gray-900">{profile.patientName}</p>
                    <p className="text-xs text-gray-500">Última análise: {new Date(profile.lastAnalysis).toLocaleDateString()}</p>
                  </td>
                  <td className="px-8 py-6">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      profile.riskLevel === 'critical' ? 'bg-red-100 text-red-700' :
                      profile.riskLevel === 'high' ? 'bg-orange-100 text-orange-700' :
                      profile.riskLevel === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-green-100 text-green-700'
                    }`}>
                      {profile.riskLevel}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${
                            profile.riskScore > 70 ? 'bg-red-500' :
                            profile.riskScore > 40 ? 'bg-yellow-500' :
                            'bg-green-500'
                          }`}
                          style={{ width: `${profile.riskScore}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-gray-600">{profile.riskScore}%</span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex flex-wrap gap-1">
                      {profile.factors.slice(0, 2).map((factor, i) => (
                        <span key={i} className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-[10px]">
                          {factor}
                        </span>
                      ))}
                      {profile.factors.length > 2 && (
                        <span className="text-[10px] text-gray-400">+{profile.factors.length - 2} mais</span>
                      )}
                    </div>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <button className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all">
                      <ChevronRight size={20} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredProfiles.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center">
                    <div className="max-w-xs mx-auto space-y-4">
                      <BrainCircuit className="mx-auto text-gray-200" size={64} />
                      <p className="text-gray-500 font-medium">Nenhuma análise preditiva disponível.</p>
                      <p className="text-sm text-gray-400">Execute a análise global para identificar pacientes em risco na sua população.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
