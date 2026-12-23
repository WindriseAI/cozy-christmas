import { useEffect } from 'react';
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast';
import { subscribeToasts } from '@/lib/toastBus';

export default function ToasterHost() {
  useEffect(() => {
    return subscribeToasts((ev) => {
      if (ev.kind === 'error') toast.error(ev.message);
      else if (ev.kind === 'info') toast(ev.message);
      else toast.success(ev.message);
    });
  }, []);

  return <GlassToaster />;
}
