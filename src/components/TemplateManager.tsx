import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Plus, FileText, Trash2, Save, ChevronRight } from 'lucide-react';
import { db, collection, onSnapshot, query, where, addDoc, deleteDoc, doc, handleFirestoreError, OperationType } from '../firebase';
import { Template } from '../types';

interface TemplateManagerProps {
  doctorId: string;
  onSelect: (content: string) => void;
  onClose: () => void;
}

export function TemplateManager({ doctorId, onSelect, onClose }: TemplateManagerProps) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newType, setNewType] = useState<Template['type']>('prescription');

  useEffect(() => {
    const q = query(
      collection(db, 'templates'),
      where('doctorId', '==', doctorId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Template));
      setTemplates(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'templates'));

    return () => unsubscribe();
  }, [doctorId]);

  const handleAddTemplate = async () => {
    if (!newTitle || !newContent) return;
    try {
      await addDoc(collection(db, 'templates'), {
        doctorId,
        title: newTitle,
        content: newContent,
        type: newType
      });
      setIsAdding(false);
      setNewTitle('');
      setNewContent('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'templates');
    }
  };

  const handleDeleteTemplate = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'templates', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `templates/${id}`);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-white w-full max-w-2xl rounded-[2.5rem] overflow-hidden shadow-2xl"
      >
        <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Modelos de Documentos</h2>
            <p className="text-sm text-gray-500">Gerencie e utilize seus templates padronizados.</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white rounded-xl transition-colors">
            <X size={24} className="text-gray-400" />
          </button>
        </div>

        <div className="p-8 max-h-[60vh] overflow-y-auto">
          {isAdding ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Título</label>
                  <input 
                    type="text" 
                    className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                    placeholder="Ex: Receita Hipertensão"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Tipo</label>
                  <select 
                    className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as any)}
                  >
                    <option value="prescription">Prescrição</option>
                    <option value="certificate">Atestado</option>
                    <option value="exam_request">Pedido de Exame</option>
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Conteúdo</label>
                <textarea 
                  className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm min-h-[150px]"
                  placeholder="Digite o conteúdo do modelo..."
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                />
              </div>
              <div className="flex gap-4">
                <button 
                  onClick={() => setIsAdding(false)}
                  className="flex-1 py-4 bg-gray-100 text-gray-600 font-bold rounded-2xl hover:bg-gray-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleAddTemplate}
                  className="flex-1 py-4 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
                >
                  <Save size={18} /> Salvar Modelo
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <button 
                onClick={() => setIsAdding(true)}
                className="w-full p-6 border-2 border-dashed border-gray-200 rounded-3xl flex flex-col items-center justify-center gap-2 text-gray-400 hover:border-blue-200 hover:text-blue-500 hover:bg-blue-50/30 transition-all"
              >
                <Plus size={32} />
                <span className="font-bold">Criar Novo Modelo</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => onSelect(template.content)}
                    className="group p-6 bg-white border border-gray-100 rounded-3xl text-left hover:border-blue-500 hover:shadow-xl hover:shadow-blue-100 transition-all relative"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                        <FileText size={20} />
                      </div>
                      <button 
                        onClick={(e) => handleDeleteTemplate(template.id, e)}
                        className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <h3 className="font-bold text-gray-900 mb-1">{template.title}</h3>
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-0.5 rounded-full">
                      {template.type === 'prescription' ? 'Prescrição' : 
                       template.type === 'certificate' ? 'Atestado' : 'Exame'}
                    </span>
                    <div className="absolute bottom-6 right-6 text-blue-500 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0">
                      <ChevronRight size={20} />
                    </div>
                  </button>
                ))}
              </div>

              {templates.length === 0 && !isAdding && (
                <div className="py-12 text-center text-gray-400">
                  Você ainda não possui modelos salvos.
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
