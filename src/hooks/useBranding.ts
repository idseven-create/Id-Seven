import { useState, useEffect } from 'react';
import { ClinicConfig } from '../types';

export function useBranding() {
  const [config, setConfig] = useState<ClinicConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBranding = async () => {
      try {
        const res = await fetch((import.meta.env.VITE_API_URL || '') + '/api/branding');
        if (res.ok) {
          const data = await res.json();
          setConfig(data);
        }
      } catch (error) {
        console.error('Error fetching branding:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchBranding();
  }, []);

  useEffect(() => {
    if (config) {
      // Apply colors to CSS variables
      if (config.primaryColor) {
        document.documentElement.style.setProperty('--primary-color', config.primaryColor);
      }
      if (config.secondaryColor) {
        document.documentElement.style.setProperty('--secondary-color', config.secondaryColor);
      }
      // Update Title
      if (config.name) {
        document.title = config.name;
      }
    } else {
      // Reset to defaults
      document.documentElement.style.setProperty('--primary-color', '#2563eb');
      document.documentElement.style.setProperty('--secondary-color', '#4f46e5');
      document.title = 'IDMedic';
    }
  }, [config]);

  return { config, loading };
}
