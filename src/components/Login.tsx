import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Chrome, Apple, ChevronUp, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { auth, googleProvider, signInWithPopup, signInWithEmailAndPassword } from '../firebase';

interface LoginProps {
  onClose?: () => void;
  onSwitchToRegister?: (type?: 'patient' | 'doctor' | 'admin') => void;
}

export function Login({ onClose, onSwitchToRegister }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTypeSelection, setShowTypeSelection] = useState(false);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onClose?.();
    } catch (err: any) {
      setError('Erro ao entrar com Google. Tente novamente.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  if (showTypeSelection) {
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
          ].map((type) => (
            <button
              key={type.id}
              onClick={() => {
                setShowTypeSelection(false);
                onSwitchToRegister?.(type.id as any);
              }}
              className="group p-8 bg-white hover:shadow-xl hover:shadow-[#007e65]/10 border border-gray-100 rounded-[2.5rem] transition-all text-center flex flex-col items-center gap-6"
            >
              <div className="w-24 h-24 rounded-full bg-gray-50 p-4 shadow-sm group-hover:scale-110 transition-transform">
                <img src={type.icon} alt={type.title} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm">{type.title}</h3>
                <p className="text-[11px] text-gray-500 leading-relaxed">{type.desc}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-12 text-center">
          <button 
            onClick={() => setShowTypeSelection(false)}
            className="text-sm font-bold text-[#007e65] hover:underline"
          >
            Voltar para o login
          </button>
        </div>
      </div>
    );
  }

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      onClose?.();
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('E-mail ou senha incorretos.');
      } else {
        setError('Erro ao fazer login. Tente novamente.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto p-6 bg-white rounded-3xl shadow-2xl">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Faça login em sua conta</h2>
      </div>

      <div className="space-y-4 mb-8">
        <button
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-[#f5f2ed] hover:bg-[#ebe8e3] text-gray-700 font-medium rounded-full transition-all disabled:opacity-50"
        >
          <Chrome size={20} className="text-[#4285F4]" />
          Continuar com Google
        </button>
        <button
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-[#f5f2ed] hover:bg-[#ebe8e3] text-gray-700 font-medium rounded-full transition-all disabled:opacity-50"
        >
          <Apple size={20} className="text-black" />
          Continuar com a Apple
        </button>
      </div>

      <div className="relative flex items-center justify-center mb-8">
        <div className="w-full border-t border-gray-200"></div>
        <span className="absolute bg-white px-4 text-sm text-gray-500">ou</span>
      </div>

      <form onSubmit={handleEmailLogin} className="space-y-6">
        <div className="space-y-2">
          <div className="relative">
            <input
              type="email"
              placeholder="E-mail"
              required
              className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#007e65] focus:border-transparent outline-none transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Senha"
              required
              className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#007e65] focus:border-transparent outline-none transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-sm text-red-600 text-center">{error}</p>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-4 bg-[#007e65] hover:bg-[#006b56] text-white font-bold rounded-full transition-all shadow-lg shadow-[#007e65]/20 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {isLoading && <Loader2 size={20} className="animate-spin" />}
          Entrar
        </button>

        <div className="text-center">
          <button type="button" className="text-sm font-medium text-[#007e65] hover:underline">
            Esqueceu sua senha?
          </button>
        </div>
      </form>

      <div className="mt-8 pt-6 border-t border-gray-100 text-center">
        <p className="text-sm text-gray-600">
          Ainda não tem conta?{' '}
          <button
            onClick={() => setShowTypeSelection(true)}
            className="font-bold text-[#007e65] hover:underline"
          >
            Faça seu cadastro!
          </button>
        </p>
      </div>

      <div className="mt-8 text-center">
        <button className="flex items-center justify-center gap-1 mx-auto text-sm font-medium text-gray-500 hover:text-gray-700 transition-colors">
          Precisa de ajuda? <ChevronUp size={16} />
        </button>
      </div>
    </div>
  );
}
