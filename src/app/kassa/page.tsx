import type { Metadata } from 'next';
import CheckoutForm from '@/components/checkout/CheckoutForm';

export const metadata: Metadata = { title: 'Kassa' };

export default function KassaPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20">
      <h1 className="text-3xl md:text-4xl font-black text-white mb-8">Kassa</h1>
      <CheckoutForm />
    </div>
  );
}
