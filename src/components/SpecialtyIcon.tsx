import * as Icons from 'lucide-react';
import { LucideProps } from 'lucide-react';

interface SpecialtyIconProps extends LucideProps {
  name: string;
}

export function SpecialtyIcon({ name, ...props }: SpecialtyIconProps) {
  const Icon = (Icons as any)[name] || Icons.Stethoscope;
  return <Icon {...props} />;
}
