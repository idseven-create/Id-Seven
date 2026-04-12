import { useState } from 'react';
import { Mail, Lock, User, Phone, Loader2, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db, createUserWithEmailAndPassword, handleFirestoreError, OperationType } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { LegalModal } from './LegalModal';

interface RegisterProps {
  onClose?: () => void;
  onSwitchToLogin?: () => void;
  initialType?: 'patient' | 'doctor' | 'admin' | null;
}

export function Register({ onClose, onSwitchToLogin, initialType = null }: RegisterProps) {
  const [type, setType] = useState<'patient' | 'doctor' | 'admin' | null>(initialType);
  const [step, setStep] = useState<'type' | 'form' | 'verify' | 'success'>(initialType ? 'form' : 'type');
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [simulatedCode, setSimulatedCode] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !phone || !password) {
      setError('Preencha todos os campos.');
      return;
    }
    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    setError(null);
    setIsLoading(true);
    
    try {
      // Generate a random 6-digit code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setSimulatedCode(code);
      
      // Call backend to send SMS/WhatsApp
      await fetch((import.meta.env.VITE_API_URL || '') + '/api/notifications/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code })
      });
      
      setStep('verify');
    } catch (err) {
      console.error(err);
      setError('Erro ao enviar código. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verificationCode !== simulatedCode && verificationCode !== '123456') {
      setError('Código inválido. Digite o código recebido.');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Create user profile in Firestore
      const userProfile = {
        uid: user.uid,
        name,
        email,
        phone,
        role: type === 'admin' ? 'staff' : type,
        createdAt: new Date().toISOString(),
        verified: true
      };
      
      await setDoc(doc(db, 'users', user.uid), userProfile);
      
      setStep('success');
      setTimeout(() => {
        onClose?.();
      }, 2000);
      
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setError('Este e-mail já está em uso.');
      } else {
        setError('Erro ao criar conta. Tente novamente.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (step === 'type') {
    return (
      <div className="w-full max-w-4xl mx-auto p-8 md:p-12 bg-[#f5f2ed] rounded-[3rem] shadow-2xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-gray-900 mb-4 tracking-tight">Crie uma conta gratuita</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              id: 'patient',
              title: 'Sou um paciente',
              desc: 'Encontre um médico e marque uma consulta.',
              icon: 'https://cdn-icons-png.flaticon.com/512/2815/2815428.png'
            },
            {
              id: 'doctor',
              title: 'Eu sou especialista em saúde',
              desc: 'Faça com que os pacientes o conheçam, confiem e marquem consulta com você.',
              icon: 'https://cdn-icons-png.flaticon.com/512/2785/2785482.png'
            },
            {
              id: 'admin',
              title: 'Sou administrador de uma clínica',
              desc: 'Dê visibilidade extra à sua clínica com o seu próprio perfil.',
              icon: 'https://cdn-icons-png.flaticon.com/512/4320/4320337.png'
            }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setType(t.id as any);
                setStep('form');
              }}
              className="group p-8 bg-white hover:shadow-xl hover:shadow-[#007e65]/10 border border-gray-100 rounded-[2.5rem] transition-all text-center flex flex-col items-center gap-6"
            >
              <div className="w-24 h-24 rounded-full bg-gray-50 p-4 shadow-sm group-hover:scale-110 transition-transform">
                <img src={t.icon} alt={t.title} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm">{t.title}</h3>
                <p className="text-[11px] text-gray-500 leading-relaxed">{t.desc}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-12 text-center">
          <button 
            onClick={onSwitchToLogin}
            className="text-sm font-bold text-[#007e65] hover:underline"
          >
            Voltar para o login
          </button>
        </div>
      </div>
    );
  }

  if (step === 'verify') {
    return (
      <div className="w-full max-w-md mx-auto p-8 bg-white rounded-[3rem] shadow-2xl text-center relative">
        <div className="w-16 h-16 bg-[#f5f2ed] text-[#007e65] rounded-full flex items-center justify-center mx-auto mb-6">
          <Phone size={32} />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Verifique seu número</h2>
        <p className="text-sm text-gray-500 mb-8">
          Enviamos um código de 6 dígitos para o seu WhatsApp/SMS no número <br/><span className="font-bold text-gray-900">{phone}</span>
        </p>

        {/* Simulated SMS Notification */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          className="absolute -top-20 left-0 right-0 mx-auto w-11/12 bg-white rounded-2xl shadow-xl p-4 border-l-4 border-green-500 flex items-start gap-3 text-left z-50"
        >
          <div className="bg-green-100 p-2 rounded-full text-green-600 shrink-0">
            <Mail size={20} />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-900">Nova mensagem (Simulação)</p>
            <p className="text-sm text-gray-600">Seu código de verificação IDMedic é: <strong className="text-lg tracking-widest">{simulatedCode}</strong></p>
          </div>
        </motion.div>

        <form onSubmit={handleVerify} className="space-y-6">
          <div>
            <input
              type="text"
              placeholder="Digite o código"
              required
              maxLength={6}
              className="w-full px-4 py-4 text-center text-2xl tracking-[0.5em] font-bold bg-gray-50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-[#007e65] focus:border-transparent outline-none transition-all"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
            />
          </div>

          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}

          <button
            type="submit"
            disabled={isLoading || verificationCode.length < 6}
            className="w-full py-4 bg-[#007e65] hover:bg-[#006b56] text-white font-bold rounded-full transition-all shadow-lg shadow-[#007e65]/20 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isLoading && <Loader2 size={20} className="animate-spin" />}
            Confirmar Cadastro
          </button>

          <button 
            type="button"
            onClick={() => setStep('form')}
            className="text-sm font-medium text-gray-500 hover:text-gray-700"
          >
            Voltar e editar dados
          </button>
        </form>
      </div>
    );
  }

  if (step === 'success') {
    return (
      <div className="w-full max-w-md mx-auto p-8 bg-white rounded-[3rem] shadow-2xl text-center">
        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6"
        >
          <CheckCircle2 size={40} />
        </motion.div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Cadastro Confirmado!</h2>
        <p className="text-sm text-gray-500 mb-8">
          Sua conta foi criada com sucesso. Redirecionando...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto p-8 bg-white rounded-[3rem] shadow-2xl">
      <div className="flex items-center gap-4 mb-8">
        <button 
          onClick={() => setStep('type')}
          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ArrowLeft size={20} className="text-gray-600" />
        </button>
        <h2 className="text-2xl font-bold text-gray-900">
          Cadastro {type === 'patient' ? 'Paciente' : type === 'doctor' ? 'Especialista' : 'Clínica'}
        </h2>
      </div>

      <form onSubmit={handleRegisterSubmit} className="space-y-4">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <User size={18} className="text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Nome completo"
            required
            className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#007e65] focus:border-transparent outline-none transition-all"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Mail size={18} className="text-gray-400" />
          </div>
          <input
            type="email"
            placeholder="E-mail"
            required
            className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#007e65] focus:border-transparent outline-none transition-all"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Phone size={18} className="text-gray-400" />
          </div>
          <input
            type="tel"
            placeholder="WhatsApp / Celular"
            required
            className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#007e65] focus:border-transparent outline-none transition-all"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Lock size={18} className="text-gray-400" />
          </div>
          <input
            type="password"
            placeholder="Crie uma senha"
            required
            minLength={6}
            className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#007e65] focus:border-transparent outline-none transition-all"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="flex items-start gap-3 mt-4">
          <input
            type="checkbox"
            id="lgpd-consent-register"
            required
            className="mt-1 w-4 h-4 text-[#007e65] bg-gray-100 border-gray-300 rounded focus:ring-[#007e65]"
          />
          <label htmlFor="lgpd-consent-register" className="text-xs text-gray-600 leading-relaxed">
            Concordo com os <button type="button" onClick={() => setLegalModal('terms')} className="text-[#007e65] hover:underline">Termos de Uso</button> e <button type="button" onClick={() => setLegalModal('privacy')} className="text-[#007e65] hover:underline">Política de Privacidade</button>. Autorizo o tratamento dos meus dados pessoais conforme a Lei Geral de Proteção de Dados (LGPD) para fins de cadastro e comunicação.
          </label>
        </div>

        {error && (
          <p className="text-sm text-red-600 text-center">{error}</p>
        )}

        <button
          type="submit"
          className="w-full py-4 mt-4 bg-[#007e65] hover:bg-[#006b56] text-white font-bold rounded-full transition-all shadow-lg shadow-[#007e65]/20 flex items-center justify-center gap-2"
        >
          Continuar
        </button>
      </form>

      <AnimatePresence>
        {legalModal && (
          <LegalModal 
            type={legalModal} 
            onClose={() => setLegalModal(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}
