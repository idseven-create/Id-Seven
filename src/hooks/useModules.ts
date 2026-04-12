import { useState, useEffect } from 'react';

export function useModules() {
  const [modules, setModules] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchModules = async () => {
      try {
        const res = await fetch((import.meta.env.VITE_API_URL || '') + '/api/modules');
        if (res.ok) {
          const data = await res.json();
          setModules(data);
        }
      } catch (error) {
        console.error('Error fetching modules:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchModules();
  }, []);

  const isEnabled = (moduleName: string) => modules[moduleName] !== false;

  return { modules, loading, isEnabled };
}
