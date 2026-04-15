import { Activity, Mail, Phone, MapPin, Facebook, Instagram, Twitter, Linkedin, Youtube, Apple, PlaySquare } from 'lucide-react';

interface FooterProps {
  onNavigate: (view: string) => void;
  onLegalClick: (type: 'terms' | 'privacy') => void;
}

export function Footer({ onNavigate, onLegalClick }: FooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-gray-900 text-gray-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <Activity size={28} className="text-[#007e65]" />
              <span className="text-2xl font-bold text-white">IDMedic</span>
            </div>
            <p className="text-sm leading-relaxed mb-5 text-gray-400">
              A plataforma de saúde digital mais completa do Brasil. Conectamos pacientes com os melhores médicos do país.
            </p>
            <div className="flex gap-3">
              {[
                { icon: Facebook, href: '#' },
                { icon: Instagram, href: '#' },
                { icon: Twitter, href: '#' },
                { icon: Linkedin, href: '#' },
                { icon: Youtube, href: '#' },
              ].map(({ icon: Icon, href }, i) => (
                <a
                  key={i}
                  href={href}
                  className="w-9 h-9 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#007e65] transition-colors"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>

          {/* For Patients */}
          <div>
            <h4 className="font-bold text-white mb-4">Para Pacientes</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Buscar médico', view: 'search' },
                { label: 'Telemedicina', view: 'search' },
                { label: 'Meus agendamentos', view: 'health' },
                { label: 'Prontuário digital', view: 'health' },
                { label: 'Exames', view: 'exams' },
              ].map((item, i) => (
                <li key={i}>
                  <button
                    onClick={() => onNavigate(item.view)}
                    className="text-sm text-gray-400 hover:text-white transition-colors text-left"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* For Doctors */}
          <div>
            <h4 className="font-bold text-white mb-4">Para Médicos</h4>
            <ul className="space-y-2.5">
              {[
                'Cadastre-se como médico',
                'Agenda online',
                'Prontuário eletrônico',
                'Telemedicina',
                'Assinatura digital',
                'IA Médica',
              ].map((item, i) => (
                <li key={i}>
                  <span className="text-sm text-gray-400 hover:text-white transition-colors cursor-pointer">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* For Clinics */}
          <div>
            <h4 className="font-bold text-white mb-4">Para Clínicas</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Planos e Preços', action: () => onNavigate('pricing') },
                { label: 'Gestão de clínica', action: () => {} },
                { label: 'Multi-unidade', action: () => {} },
                { label: 'Faturamento', action: () => {} },
                { label: 'API para desenvolvedores', action: () => {} },
              ].map((item, i) => (
                <li key={i}>
                  <button onClick={item.action} className="text-sm text-gray-400 hover:text-white transition-colors text-left">
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Row */}
        <div className="border-t border-white/10 pt-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap gap-4 text-xs text-gray-500">
              <span>© {currentYear} IDMedic. Todos os direitos reservados.</span>
              <span>CNPJ: 00.000.000/0001-00</span>
            </div>
            <div className="flex gap-4 text-xs text-gray-500">
              <button onClick={() => onLegalClick('terms')} className="hover:text-white transition-colors">
                Termos de Uso
              </button>
              <button onClick={() => onLegalClick('privacy')} className="hover:text-white transition-colors">
                Política de Privacidade
              </button>
              <span>LGPD</span>
              <span>CFM</span>
            </div>
          </div>

          {/* Disclaimer */}
          <div className="mt-4 p-3 bg-white/5 rounded-lg text-xs text-gray-500 leading-relaxed">
            <strong className="text-gray-400">Aviso:</strong> O IDMedic é uma plataforma de intermediação entre pacientes e profissionais de saúde. 
            Não realizamos diagnósticos médicos. A responsabilidade pelo atendimento médico é exclusivamente do profissional de saúde. 
            Sempre consulte um médico para diagnóstico e tratamento de doenças.
          </div>
        </div>
      </div>
    </footer>
  );
}
