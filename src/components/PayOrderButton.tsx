'use client';

import { useTransition } from 'react';
import { CreditCard } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { initiatePortPosPayment } from '@/services/Payment';

const FALLBACK_ERROR = 'Could not start the payment. Please try again.';

export function PayOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handlePay = () => {
    startTransition(async () => {
      const result = await initiatePortPosPayment(orderId).catch(() => null);
      const paymentUrl = result?.data?.paymentUrl;

      if (result?.success && paymentUrl) {
        window.location.href = paymentUrl;
        return;
      }

      toast.error(result?.message ?? FALLBACK_ERROR);
      // The order may have changed meanwhile, e.g. it was already paid
      router.refresh();
    });
  };

  return (
    <Button type="button" onClick={handlePay} disabled={isPending}>
      <CreditCard className="size-4" />
      {isPending ? 'Opening payment...' : 'Pay now'}
    </Button>
  );
}
