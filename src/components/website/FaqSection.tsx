import React, { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';

interface FaqItem {
  question: string;
  answer: string;
  category: string;
}

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs: FaqItem[] = [
    {
      category: 'Service Logistics',
      question: 'Do I need a private closed garage or does an open apartment parking slot work?',
      answer:
        'Any standard car parking slot is sufficient! Whether it is your apartment basement, an open society parking bay, an office driveway, or a quiet residential curbside. Our mobile workshop vans are 100% self-powered (equipped with high-output inverters and silent lithium storage) and carry zero-spill hydraulic extraction pans, so we require zero electricity or water from your premises.',
    },
    {
      category: 'Parts & Pricing',
      question: 'How do you guarantee that replacement parts are 100% genuine OEM?',
      answer:
        'All spare parts (filters, brake pads, spark plugs, synthetic oils, suspension components) arrive in sealed manufacturer boxes with verifiable QR codes, holograms, and serial numbers. Before installation, our technician breaks the seal in front of you (or uploads high-resolution barcode photos to your digital service portal) so you can verify authenticity yourself.',
    },
    {
      category: 'Estimates & Approval',
      question: 'What happens if additional issues are discovered during the 50-point inspection?',
      answer:
        'We never perform work without your explicit digital approval. If our micrometer shows worn brake rotors or a leaking shock absorber, the technician uploads photographic proof along with an exact, fixed-cost itemized quote (showing parts and labor separately). You can approve or decline individual line items directly on your phone with a single tap.',
    },
    {
      category: 'Luxury & German Vehicles',
      question: 'Can you service German and premium luxury cars (BMW, Audi, Mercedes, Volvo)?',
      answer:
        'Yes. Our mobile workshop units carry dealer-level multi-brand diagnostic scanners capable of communicating with all German ECU architectures (including CBS service interval resets, EPB electronic parking brake retraction, and battery registration). We supply authentic OEM/OES components such as Brembo ceramic pads, Motul/Mobil-1 European synthetic lubricants, and Mann filters.',
    },
    {
      category: 'Time & Presence',
      question: 'Do I have to stand by the car while the technician is working?',
      answer:
        'Not at all. Most of our customers hand over the keys and return to their home, office work, or weekend relaxation. You will receive live photo and video updates at every milestone. Once completed and test driven, the technician notifies you for a final inspection and key handover.',
    },
    {
      category: 'Warranty & Invoicing',
      question: 'What warranty is provided on mobile workshop repairs?',
      answer:
        'All periodic services and mechanical repairs carry our 12-Month / 10,000 km nationwide warranty. Your warranty certificate and digital service invoice are automatically saved in your Mechapro portal and backed by our cloud database.',
    },
    {
      category: 'Payment',
      question: 'When and how do I pay?',
      answer:
        'You pay only after the service is fully completed and you are 100% satisfied. We accept all contactless digital payment methods: UPI (Google Pay, PhonePe, Paytm), Credit/Debit Cards via mobile POS, and NetBanking.',
    },
  ];

  return (
    <section id="faq" className="py-16 sm:py-20 border-b border-[#262626] bg-[#0A0A0A]">
      <div className="max-w-[1360px] mx-auto px-6 sm:px-10">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-[11px] font-mono-tech tracking-[0.14em] text-[#A3E635] uppercase">
            <HelpCircle size={13} />
            <span>CLARITY & REASSURANCE</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold uppercase text-white mt-2 tracking-tight">
            Frequently Asked Questions.
          </h2>
          <p className="text-sm sm:text-base text-[#999999] mt-3 leading-relaxed">
            Everything you need to know about our mobile service vans, parts sourcing, warranty terms,
            and on-site service logistics.
          </p>
        </div>

        {/* FAQ Accordion */}
        <div className="mt-12 max-w-4xl space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className={`border transition-colors ${
                  isOpen
                    ? 'border-[#FF7A00] bg-[#120F0B]'
                    : 'border-[#242424] bg-[#111111] hover:border-[#383838]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full text-left p-5 sm:p-6 flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3 pr-2">
                    <span className="font-mono-tech text-xs text-[#FF7A00] shrink-0">
                      0{idx + 1}
                    </span>
                    <strong className="text-sm sm:text-base font-semibold text-white">
                      {faq.question}
                    </strong>
                  </div>

                  <div
                    className={`w-7 h-7 rounded-full grid place-items-center shrink-0 transition-transform ${
                      isOpen
                        ? 'bg-[#FF7A00] text-black rotate-180'
                        : 'bg-[#1C1C1C] text-[#888888]'
                    }`}
                  >
                    <ChevronDown size={15} />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-5 sm:px-6 pb-6 pt-1 text-xs sm:text-sm text-[#CCCCCC] leading-relaxed border-t border-[#221B13]/60">
                    <div className="flex items-center gap-2 mb-2 font-mono-tech text-[10px] text-[#A3E635] uppercase">
                      <span>CATEGORY: {faq.category}</span>
                    </div>
                    <p>{faq.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Still have questions */}
        <div className="mt-10 p-6 border border-[#222222] bg-[#0E0E0E] flex flex-wrap items-center justify-between gap-4 max-w-4xl">
          <div>
            <strong className="text-sm font-semibold text-white block">
              Still have a specific question about your car model?
            </strong>
            <span className="text-xs text-[#888888]">
              Speak directly with a Mechapro service consultant.
            </span>
          </div>

          <a
            href="tel:18006324277"
            className="px-4 py-2 border border-[#FF7A00] hover:bg-[#FF7A00] text-[#FF7A00] hover:text-black text-xs font-mono-tech uppercase tracking-wider transition-colors"
          >
            Call Technical Support: 1800-MECHAPRO →
          </a>
        </div>
      </div>
    </section>
  );
}
