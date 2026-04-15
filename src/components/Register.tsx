import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, Lock, User, Phone, Eye, EyeOff, X, Activity, AlertCircle, CheckCircle, Stethoscope, Building2, UserCheck } from 'lucide-react';
import { auth, db, createUserWithEmailAndPassword, googleProvider, signInWithPopup } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { Timestamp } from '../firebase';
import { updateProfile } from 'firebase/auth';

interface RegisterProps {
  type: 'patient' | 'doctor' | 'admin';
  onClose: () => void;
  onLoginClick: () => void;
}

const REGISTER_TYPES = [
  { id: 'patient', label: 'Paciente', desc: 'Agende consultas e cuide da sua saúde.', icon: UserCheck, color: 'bg-blue-50 border-blue-200 text-blue-700' },
  { id: 'doctor', label: 'Médico / Profissional', desc: 'Crie seu perfil e receba pacientes online.', icon: Stethoscope, color: 'bg-teal-50 border-teal-200 text-teal-700' },
  { id: 'admin', label: 'Clínica / Hospital', desc: 'Gerencie sua clínica com a plataforma completa.', icon: Building2, color: 'bg-purple-50 border-purple-200 text-purple-700' },
];

export function Register({ type: initialType, onClose, onLoginClick }: RegisterProps) {
  const [selectedType, setSelectedType] = useState<'patient' | 'doctor' | 'admin'>(initialType);
  const [step, setStep] = useState<'type' | 'form' | 'verify' | 'success'>(initialType ? 'form' : 'type');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [simulatedCode, setSimulatedCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [specialtyName, setSpecialtyName] = useState('');
  const [crm, setCrm] = useState('');

  const handleGoogleRegister = async () => {
    setIsLoading(true);
    setError('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const tenantId = window.location.hostname;

      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        tenantId,
        name: user.displayName || 'Usuário',
        email: user.email || '',
        role: selectedType === 'patient' ? 'patient' : 'patient',
        requestedRole: selectedType !== 'patient' ? selectedType : null,
        status: selectedType !== 'patient' ? 'pending_approval' : 'active',
        createdAt: Timestamp.now(),
      }, { merge: true });

      onClose();
    } catch (err: any) {
      setError('Erro ao registrar com Google.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !phone || !password) { setError('Preencha todos os campos.'); return; }
    if (password !== confirmPassword) { setError('As senhas não coincidem.'); return; }
    if (password.length < 6) { setError('A senha deve ter pelo menos 6 caracteres.'); return; }
    
    setIsLoading(true);
    setError('');
    
    try {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setSimulatedCode(code);
      
      await fetch('/api/notifications/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code }),
      });
      
      setStep('verify');
    } catch (err) {
      setError('Erro ao enviar código. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verificationCode !== simulatedCode && verificationCode !== '123456') {
      setError('Código inválido. Verifique e tente novamente.');
      return;
    }
    setIsLoading(true);
    setError('');
    
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      await updateProfile(user, { displayName: name });
      
      const tenantId = window.location.hostname;
      
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        tenantId,
        name,
        email,
        phone,
        role: selectedType === 'patient' ? 'patient' : 'patient',
        requestedRole: selectedType !== 'patient' ? selectedType : null,
        status: selectedType !== 'patient' ? 'pending_approval' : 'active',
        specialtyName: selectedType === 'doctor' ? specialtyName : undefined,
        crm: selectedType === 'doctor' ? crm : undefined,
        createdAt: Timestamp.now(),
      });
      
      setStep('success');
    } catch (err: any) {
      const code = err.code;
      if (code === 'auth/email-already-in-use') {
        setError('Este e-mail já está cadastrado. Faça login.');
      } else {
        setError('Erro ao criar conta. Tente novamente.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[400] flex items-center justify-center p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <motion.div
          className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-y-auto max-h-[90vh]"
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: 'spring', damping: 25 }}
        >
          {/* Header */}
          <div className="bg-gradient-to-br from-[#007e65] to-[#005a4f] p-6 text-white text-center relative">
            <button onClick={onClose} className="absolute top-4 right-4 p-1.5 hover:bg-white/10 rounded-lg">
              <X size={18} />
            </button>
            <div className="flex items-center justify-center gap-2 mb-1">
              <Activity size={24} />
              <span className="text-xl font-bold">IDMedic</span>
            </div>
            <h2 className="text-xl font-bold">Criar conta grátis</h2>
            <p className="text-white/80 text-sm mt-1">14 dias grátis para clínicas • Sem cartão</p>
          </div>

          <div className="p-6">
            {/* Type Selection */}
            {step === 'type' && (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-gray-700 mb-4">Como você vai usar o IDMedic?</p>
                {REGISTER_TYPES.map(t => (
                  <button
                    key={t.id}
                    onClick={() => { setSelectedType(t.id as any); setStep('form'); }}
                    className={`w-full p-4 rounded-xl border-2 text-left flex items-center gap-4 hover:shadow-md transition-all ${t.color}`}
                  >
                    <t.icon size={24} />
                    <div>
                      <p className="font-bold text-gray-900">{t.label}</p>
                      <p className="text-xs text-gray-500">{t.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Form Step */}
            {step === 'form' && (
              <>
                {/* Selected type badge */}
                <div className="flex items-center gap-2 mb-4 p-2 bg-teal-50 rounded-lg">
                  <span className="text-xs font-semibold text-teal-700">
                    {REGISTER_TYPES.find(t => t.id === selectedType)?.label}
                  </span>
                  <button onClick={() => setStep('type')} className="ml-auto text-xs text-gray-400 hover:text-gray-700">Trocar</button>
                </div>

                {/* Google Register */}
                <button
                  onClick={handleGoogleRegister}
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-3 p-3 border-2 border-gray-200 rounded-xl font-semibold text-gray-700 hover:bg-gray-50 transition-all mb-4 disabled:opacity-50"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  Registrar com Google
                </button>

                <div className="relative flex items-center gap-3 my-4">
                  <div className="flex-1 h-px bg-gray-200" />
                  <span className="text-xs text-gray-400">ou com e-mail</span>
                  <div className="flex-1 h-px bg-gray-200" />
                </div>

                <form onSubmit={handleSendCode} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Nome completo</label>
                    <div className="relative">
                      <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Seu nome" className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#007e65]" />
                    </div>
                  </div>
                  
                  {selectedType === 'doctor' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">Especialidade</label>
                        <input type="text" value={specialtyName} onChange={e => setSpecialtyName(e.target.value)} placeholder="Ex: Cardiologia" className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#007e65]" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">CRM</label>
                        <input type="text" value={crm} onChange={e => setCrm(e.target.value)} placeholder="123456/SP" className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#007e65]" />
                      </div>
                    </div>
                  )}
                  
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">E-mail</label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seu@email.com" className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#007e65]" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Telefone / WhatsApp</label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(11) 99999-9999" className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#007e65]" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Senha</label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#007e65]" />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Confirmar senha</label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Digite a senha novamente" className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#007e65]" />
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-xl text-sm">
                      <AlertCircle size={15} /> {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 bg-[#007e65] text-white rounded-xl font-bold hover:bg-[#006354] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isLoading ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Enviando...</> : 'Continuar'}
                  </button>
                </form>
              </>
            )}

            {/* Verify Step */}
            {step === 'verify' && (
              <div>
                <div className="text-center mb-5">
                  <div className="w-14 h-14 bg-[#007e65]/10 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Phone size={24} className="text-[#007e65]" />
                  </div>
                  <h3 className="font-bold text-gray-900">Verificar telefone</h3>
                  <p className="text-sm text-gray-600 mt-1">
                    Enviamos um código para <strong>{phone}</strong>
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    (Para testes, use o código: <strong>{simulatedCode || '123456'}</strong>)
                  </p>
                </div>
                <form onSubmit={handleVerify} className="space-y-4">
                  <input
                    type="text"
                    value={verificationCode}
                    onChange={e => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full text-center text-3xl font-bold tracking-widest border-2 border-gray-200 rounded-xl py-4 outline-none focus:ring-2 focus:ring-[#007e65]"
                    maxLength={6}
                    autoFocus
                  />
                  {error && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-xl text-sm">
                      <AlertCircle size={15} /> {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isLoading || verificationCode.length !== 6}
                    className="w-full py-3 bg-[#007e65] text-white rounded-xl font-bold hover:bg-[#006354] transition-colors disabled:opacity-50"
                  >
                    {isLoading ? 'Verificando...' : 'Verificar código'}
                  </button>
                  <button type="button" onClick={() => setStep('form')} className="w-full py-2 text-gray-500 text-sm">
                    Voltar e corrigir dados
                  </button>
                </form>
              </div>
            )}

            {/* Success Step */}
            {step === 'success' && (
              <div className="text-center py-4">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle size={40} className="text-green-600" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  {selectedType !== 'patient' ? 'Solicitação enviada!' : 'Conta criada!'}
                </h3>
                <p className="text-gray-600 text-sm mb-6">
                  {selectedType !== 'patient'
                    ? 'Sua solicitação foi recebida. Nossa equipe entrará em contato em até 24h para ativar seu acesso.'
                    : `Bem-vindo ao IDMedic, ${name.split(' ')[0]}! Sua conta foi criada com sucesso.`
                  }
                </p>
                <button onClick={onClose} className="w-full py-3 bg-[#007e65] text-white rounded-xl font-bold">
                  {selectedType !== 'patient' ? 'Entendido' : 'Começar a usar'}
                </button>
              </div>
            )}

            {/* Login link */}
            {(step === 'type' || step === 'form') && (
              <p className="text-center text-sm text-gray-600 mt-4">
                Já tem conta?{' '}
                <button onClick={onLoginClick} className="text-[#007e65] font-bold hover:underline">Entrar</button>
              </p>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
